import {
  getDatasetMeta as getStoredDatasetMeta,
  getDatasetRecord,
  saveDashboardArtifacts,
  updateDatasetActiveSheet
} from "./datasetStore";
import { analyzeSheet, generateCharts, generateSummary } from "./pythonClient";
import { generateInsightsFromSummary } from "./geminiService";
import { DashboardPayload, Insight } from "../types";

function createNotFoundError(message: string) {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = 404;
  return error;
}

function shouldRegenerateDashboard(
  dashboard: Omit<DashboardPayload, "dataset"> | undefined
) {
  if (!dashboard) {
    return true;
  }

  const hasRecommendation = dashboard.insights.some(
    (insight) => insight.type === "recommendation"
  );
  const hasRichChartMetadata = dashboard.charts.every(
    (chart) => chart.meta?.lens && chart.meta?.businessQuestion
  );

  return dashboard.charts.length === 0 || !hasRecommendation || !hasRichChartMetadata;
}

function buildRecommendationInsight(summary: Record<string, unknown>): Insight | null {
  const recommendation = summary.recommendation;

  if (!recommendation || typeof recommendation !== "object") {
    return null;
  }

  const title =
    typeof (recommendation as { title?: unknown }).title === "string"
      ? String((recommendation as { title: string }).title)
      : "Recommended Next Move";
  const text =
    typeof (recommendation as { summary?: unknown }).summary === "string"
      ? String((recommendation as { summary: string }).summary)
      : "";

  if (!text) {
    return null;
  }

  const rawPriority = (recommendation as { priority?: unknown }).priority;
  const priority =
    rawPriority === "high" || rawPriority === "medium" || rawPriority === "low"
      ? rawPriority
      : "medium";
  const evidence = Array.isArray((recommendation as { evidence?: unknown[] }).evidence)
    ? (recommendation as { evidence: unknown[] }).evidence.map((item) => String(item))
    : [];
  const actions = Array.isArray((recommendation as { actions?: unknown[] }).actions)
    ? (recommendation as { actions: unknown[] }).actions.map((item) => String(item))
    : [];

  return {
    id: "recommendation_1",
    type: "recommendation",
    title,
    text,
    priority,
    evidence,
    actions
  };
}

export async function ensureDashboardForSheet(
  datasetId: string,
  requestedSheet?: string,
  forceRefresh = false
) {
  const record = await getDatasetRecord(datasetId);
  const sheetName = requestedSheet || record.meta.activeSheet;
  const sheet = record.sheets[sheetName];

  if (!sheet) {
    throw createNotFoundError(`Sheet "${sheetName}" was not found for dataset ${datasetId}.`);
  }

  if (sheet.status !== "ready" || !sheet.cleanedPath) {
    const error = new Error(
      `Sheet "${sheetName}" is not analyzable. Current status: ${sheet.status}.`
    ) as Error & { statusCode: number };
    error.statusCode = 400;
    throw error;
  }

  if (forceRefresh || shouldRegenerateDashboard(record.dashboards[sheetName])) {
    const [analysis, charts, summary] = await Promise.all([
      analyzeSheet({
        dataset_id: datasetId,
        cleaned_path: sheet.cleanedPath,
        sheet_name: sheetName
      }),
      generateCharts({
        dataset_id: datasetId,
        cleaned_path: sheet.cleanedPath,
        sheet_name: sheetName
      }),
      generateSummary({
        dataset_id: datasetId,
        cleaned_path: sheet.cleanedPath,
        sheet_name: sheetName
      })
    ]);

    const aiInsights = await generateInsightsFromSummary(summary.summary);
    const recommendationInsight = buildRecommendationInsight(summary.summary);
    const insights = [
      ...(recommendationInsight ? [recommendationInsight] : []),
      {
        id: "summary_0",
        type: "summary" as const,
        text: aiInsights.executiveSummary
      },
      ...aiInsights.insights
    ];

    await saveDashboardArtifacts(datasetId, sheetName, {
      activeSheet: {
        name: sheet.name,
        key: sheet.key,
        status: sheet.status,
        rowCount: sheet.rowCount,
        columnCount: sheet.columnCount,
        message: sheet.message
      },
      kpis: analysis.kpis,
      charts: charts.charts,
      insights,
      suggestedQuestions:
        aiInsights.suggestedQuestions.length > 0
          ? aiInsights.suggestedQuestions
          : analysis.suggested_questions,
      cleaningReport: analysis.cleaning_report,
      schemaProfile: analysis.schema_profile
    });
  }

  await updateDatasetActiveSheet(datasetId, sheetName);
  const freshRecord = await getDatasetRecord(datasetId);

  return {
    ...freshRecord.dashboards[sheetName],
    dataset: freshRecord.meta
  } as DashboardPayload;
}

export async function getDatasetMeta(datasetId: string) {
  return getStoredDatasetMeta(datasetId);
}
