import { getDatasetRecord, saveChatExchange } from "./datasetStore";
import { ensureDashboardForSheet } from "./dashboardService";
import { isQuestionRelevantToSheet } from "./chatRelevanceService";
import { generateQueryPlan } from "./geminiService";
import { queryData } from "./pythonClient";

function createBadRequest(message: string) {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = 400;
  return error;
}

export async function runChatQuery(datasetId: string, message: string, requestedSheet?: string) {
  const record = await getDatasetRecord(datasetId);
  const sheetName = requestedSheet || record.meta.activeSheet;
  const sheet = record.sheets[sheetName];

  if (!sheet) {
    throw createBadRequest(`Sheet "${sheetName}" was not found.`);
  }

  if (sheet.status !== "ready" || !sheet.cleanedPath) {
    throw createBadRequest(`Sheet "${sheetName}" is not ready for chat.`);
  }

  if (
    !isQuestionRelevantToSheet({
      question: message,
      sheetName,
      schema: sheet.schemaProfile,
      sampleRows: sheet.sampleRows
    })
  ) {
    const fallbackMessage = "Not able to find.";
    const nextHistory = await saveChatExchange({
      datasetId,
      sheetName,
      userMessage: message,
      assistantMessage: fallbackMessage,
      answerType: "text"
    });

    return {
      answerType: "text" as const,
      message: fallbackMessage,
      history: nextHistory
    };
  }

  await ensureDashboardForSheet(datasetId, sheetName);

  const history = record.chatHistory[sheetName] || [];
  const plan = await generateQueryPlan({
    datasetId,
    sheet: sheetName,
    question: message,
    schema: sheet.schemaProfile,
    sampleRows: sheet.sampleRows,
    history
  });

  if (!plan) {
    const fallbackMessage = "Not able to find.";
    const nextHistory = await saveChatExchange({
      datasetId,
      sheetName,
      userMessage: message,
      assistantMessage: fallbackMessage,
      answerType: "text"
    });

    return {
      answerType: "text" as const,
      message: fallbackMessage,
      history: nextHistory
    };
  }

  const result = await queryData({
    dataset_id: datasetId,
    cleaned_path: sheet.cleanedPath,
    sheet_name: sheetName,
    plan
  });

  const nextHistory = await saveChatExchange({
    datasetId,
    sheetName,
    userMessage: message,
    assistantMessage: result.message,
    answerType: result.answerType,
    table: result.table,
    chart: result.chart,
    executedPlan: result.executedPlan
  });

  return {
    ...result,
    history: nextHistory
  };
}
