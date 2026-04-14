import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Copy, RefreshCcw, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { DashboardPayload, SheetMeta } from "../types";
import { ChartRenderer } from "./ChartRenderer";
import { InsightsPanel } from "./InsightsPanel";
import { KPICard } from "./KPICard";
import { RecommendationCard } from "./RecommendationCard";

type DashboardProps = {
  datasetId: string;
  dashboard: DashboardPayload;
  onRefresh: () => void;
  onSheetChange: (sheet: string) => void;
  onDeleteSheet: (sheet: SheetMeta) => void;
  onDeleteDataset: () => void;
  deletingSheetKey?: string | null;
  deletingDataset?: boolean;
};

export function Dashboard({
  datasetId,
  dashboard,
  onRefresh,
  onSheetChange,
  onDeleteSheet,
  onDeleteDataset,
  deletingSheetKey,
  deletingDataset
}: DashboardProps) {
  const recommendation = useMemo(
    () => dashboard.insights.find((insight) => insight.type === "recommendation"),
    [dashboard.insights]
  );
  const nonRecommendationInsights = useMemo(
    () => dashboard.insights.filter((insight) => insight.type !== "recommendation"),
    [dashboard.insights]
  );
  const chartLenses = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set(dashboard.charts.map((chart) => chart.meta?.lens || "Overview"))
      )
    ],
    [dashboard.charts]
  );
  const [activeLens, setActiveLens] = useState("All");
  const [selectedChartId, setSelectedChartId] = useState<string | null>(
    dashboard.charts[0]?.id ?? null
  );
  const [copiedQuestion, setCopiedQuestion] = useState<string | null>(null);

  useEffect(() => {
    setActiveLens("All");
    setSelectedChartId(dashboard.charts[0]?.id ?? null);
  }, [dashboard.activeSheet.name, dashboard.dataset.id, dashboard.charts]);

  useEffect(() => {
    if (!copiedQuestion) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setCopiedQuestion(null);
    }, 1600);

    return () => window.clearTimeout(timeout);
  }, [copiedQuestion]);

  const filteredCharts = useMemo(
    () =>
      dashboard.charts.filter((chart) =>
        activeLens === "All" ? true : (chart.meta?.lens || "Overview") === activeLens
      ),
    [activeLens, dashboard.charts]
  );

  useEffect(() => {
    if (!filteredCharts.length) {
      setSelectedChartId(null);
      return;
    }

    if (!filteredCharts.some((chart) => chart.id === selectedChartId)) {
      setSelectedChartId(filteredCharts[0].id);
    }
  }, [filteredCharts, selectedChartId]);

  const featuredChart =
    filteredCharts.find((chart) => chart.id === selectedChartId) || filteredCharts[0];
  const secondaryCharts = filteredCharts.filter((chart) => chart.id !== featuredChart?.id);

  async function handleCopyQuestion(question: string) {
    try {
      await navigator.clipboard.writeText(question);
    } catch {
      // Best effort only.
    }
    setCopiedQuestion(question);
  }

  return (
    <div className="space-y-5">
      <div className="glass-card p-5 sm:p-6">
        <div className="space-y-3">
          <span className="inline-flex rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-slate-500">
            Automated Dashboard
          </span>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold tracking-tight text-ink sm:text-xl">
                {dashboard.dataset.name}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {dashboard.activeSheet.name} sheet with {dashboard.charts.length} decision charts and{" "}
                {dashboard.kpis.length} KPI highlights.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:flex-nowrap lg:justify-end">
              <select
                value={dashboard.activeSheet.name}
                onChange={(event) => onSheetChange(event.target.value)}
                className="min-w-[220px] rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 outline-none"
              >
                {dashboard.dataset.sheets.map((sheet) => (
                  <option key={sheet.name} value={sheet.name} disabled={sheet.status !== "ready"}>
                    {sheet.name} {sheet.status !== "ready" ? `(${sheet.status})` : ""}
                  </option>
                ))}
              </select>
              <button
                onClick={onRefresh}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-slate-300"
              >
                <RefreshCcw className="h-4 w-4" />
                Refresh
              </button>
              <button
                type="button"
                onClick={onDeleteDataset}
                disabled={deletingDataset}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" />
                Delete Dataset
              </button>
              <Link
                to={`/chart-ideas/${datasetId}`}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Chart Ideas
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
              Sheet Manager
            </p>
          </div>
        </div>

        <div className="subtle-scrollbar mt-4 grid max-h-[320px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
          {dashboard.dataset.sheets.map((sheet) => {
            const isActive = sheet.name === dashboard.activeSheet.name;
            const isDeleting = deletingSheetKey === sheet.key;
            const isReady = sheet.status === "ready";

            return (
              <div
                key={sheet.key}
                className={`flex min-w-0 items-center justify-between gap-3 rounded-[22px] border px-3.5 py-2.5 transition ${
                  isActive
                    ? "border-slate-900 bg-slate-950 text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                {isReady ? (
                  <button
                    type="button"
                    onClick={() => onSheetChange(sheet.name)}
                    className={`flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold leading-5 ${
                      isActive ? "text-white" : "text-slate-700"
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate">{sheet.name}</span>
                    <span
                      className={`inline-flex flex-shrink-0 rounded-full px-2 py-1 text-[10px] font-medium uppercase tracking-[0.18em] ${
                        isActive ? "text-white/70" : "text-slate-400"
                      }`}
                    >
                      {sheet.status}
                    </span>
                  </button>
                ) : (
                  <div className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <p
                      className={`min-w-0 flex-1 truncate text-sm font-semibold leading-5 ${
                        isActive ? "text-white" : "text-slate-700"
                      }`}
                    >
                      {sheet.name}
                    </p>
                    <p
                      className={`inline-flex flex-shrink-0 rounded-full px-2 py-1 text-[10px] uppercase tracking-[0.18em] ${
                        isActive ? "text-white/70" : "text-slate-400"
                      }`}
                    >
                      {sheet.status}
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onDeleteSheet(sheet)}
                  disabled={isDeleting}
                  className={`inline-flex h-[34px] w-[34px] items-center justify-center rounded-full transition ${
                    isActive
                      ? "bg-white/10 text-white hover:bg-white/20"
                      : "bg-rose-50 text-rose-600 hover:bg-rose-100"
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                  title={`Delete ${sheet.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {dashboard.kpis.map((kpi) => (
          <KPICard key={kpi.id} kpi={kpi} />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <RecommendationCard recommendation={recommendation} />

        <div className="glass-card p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
                Boardroom Prompts
              </p>
              <h3 className="mt-1 text-2xl font-bold text-ink">Questions to pressure-test next</h3>
            </div>
            <div className="rounded-2xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white">
              {filteredCharts.length}/{dashboard.charts.length} charts
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {dashboard.suggestedQuestions.length ? (
              dashboard.suggestedQuestions.map((question) => {
                const copied = copiedQuestion === question;

                return (
                  <button
                    key={question}
                    type="button"
                    onClick={() => void handleCopyQuestion(question)}
                    className="flex w-full items-center justify-between gap-3 rounded-[22px] border border-slate-200 bg-white px-4 py-4 text-left transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <span className="text-sm font-medium leading-6 text-slate-700">{question}</span>
                    <span
                      className={`inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl ${
                        copied ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-4 text-sm text-slate-600">
                Suggested business prompts will appear here when the sheet has enough structure.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="glass-card p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
              Decision Explorer
            </p>
            <h3 className="mt-1 text-2xl font-bold text-ink">Filter charts by business lens</h3>
          </div>

          <div className="flex flex-wrap gap-2">
            {chartLenses.map((lens) => (
              <button
                key={lens}
                type="button"
                onClick={() => setActiveLens(lens)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  activeLens === lens
                    ? "bg-slate-950 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {lens}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          {filteredCharts.map((chart) => (
            <button
              key={chart.id}
              type="button"
              onClick={() => setSelectedChartId(chart.id)}
              className={`rounded-[20px] px-4 py-3 text-left text-sm font-semibold transition ${
                selectedChartId === chart.id
                  ? "bg-slate-950 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              {chart.title}
            </button>
          ))}
        </div>
      </div>

      {featuredChart ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
                Featured View
              </p>
              <h3 className="mt-1 text-2xl font-bold text-ink">{featuredChart.title}</h3>
            </div>
            <span className="rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-slate-500">
              {featuredChart.meta?.lens || "Overview"}
            </span>
          </div>
          <ChartRenderer chart={featuredChart} />
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-2">
        {secondaryCharts.map((chart) => (
          <ChartRenderer key={chart.id} chart={chart} />
        ))}
      </div>

      <InsightsPanel insights={nonRecommendationInsights} />

      <div className="grid gap-4 xl:grid-cols-[1fr_0.8fr]">
        <div className="glass-card p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
            Cleaning Actions
          </p>
          <div className="mt-4 space-y-3">
            {dashboard.cleaningReport.actions.length ? (
              dashboard.cleaningReport.actions.map((action) => (
                <div key={action} className="rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-600">
                  {action}
                </div>
              ))
            ) : (
              <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
                No cleaning actions were required for this sheet.
              </div>
            )}
          </div>
        </div>

        <div className="glass-card p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
            Data Warnings
          </p>
          <div className="mt-4 space-y-3">
            {dashboard.cleaningReport.warnings.length ? (
              dashboard.cleaningReport.warnings.map((warning) => (
                <div key={warning} className="rounded-2xl bg-amber-50 p-4 text-sm leading-7 text-amber-700">
                  {warning}
                </div>
              ))
            ) : (
              <div className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-700">
                No active quality warnings for this sheet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
