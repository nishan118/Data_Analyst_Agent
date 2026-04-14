import { LayoutDashboard, Lightbulb, RefreshCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchDashboard } from "../api/datasets";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { useAppStore } from "../store/appStore";
import { buildChartIdeas } from "../utils/chartIdeas";
import { formatCompactValue, formatLabel } from "../utils/format";

const columnGroupStyles = {
  numeric: "bg-emerald-50 text-emerald-700",
  categorical: "bg-sky-50 text-sky-700",
  date: "bg-amber-50 text-amber-700",
  boolean: "bg-violet-50 text-violet-700"
} as const;

const inferredTypeLabels: Record<string, string> = {
  numeric: "Numeric",
  categorical: "Categorical",
  datetime: "Date",
  boolean: "Boolean",
  mixed: "Mixed",
  unknown: "Unknown"
};

export function ChartIdeasPage() {
  const { datasetId = "" } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const dashboard = useAppStore((state) => state.dashboard);
  const activeSheet = useAppStore((state) => state.activeSheet);
  const setActiveDatasetId = useAppStore((state) => state.setActiveDatasetId);
  const setDatasetMeta = useAppStore((state) => state.setDatasetMeta);
  const setDashboard = useAppStore((state) => state.setDashboard);
  const setActiveSheet = useAppStore((state) => state.setActiveSheet);

  useEffect(() => {
    if (!datasetId) {
      return;
    }

    let cancelled = false;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      try {
        const data = await fetchDashboard(datasetId, activeSheet || undefined);
        if (cancelled) {
          return;
        }

        setActiveDatasetId(datasetId);
        setDatasetMeta(data.dataset);
        setDashboard(data);
        setActiveSheet(data.activeSheet.name);
      } catch (loadError) {
        if (!cancelled) {
          setError("Unable to load chart ideas right now. Please try again.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [datasetId, activeSheet, refreshKey, setActiveDatasetId, setActiveSheet, setDashboard, setDatasetMeta]);

  const chartIdeas = useMemo(
    () => buildChartIdeas(dashboard?.schemaProfile),
    [dashboard?.schemaProfile]
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-32" lines={4} />
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <LoadingSkeleton key={index} className="h-28" lines={2} />
          ))}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <LoadingSkeleton key={index} className="h-52" lines={4} />
          ))}
        </div>
      </div>
    );
  }

  if (!dashboard || error) {
    return (
      <div className="glass-card p-8">
        <h2 className="text-2xl font-bold text-ink">Chart Ideas Unavailable</h2>
        <p className="mt-3 text-slate-600">{error || "No dataset schema is available yet."}</p>
      </div>
    );
  }

  const currentDashboard = dashboard;
  const rowCount = currentDashboard.activeSheet.rowCount ?? currentDashboard.dataset.rowCount;
  const columnCount = currentDashboard.schemaProfile.columns.length;
  const columnGroups = [
    {
      key: "numeric",
      label: "Numeric Columns",
      description: "Use these for totals, averages, distributions, and scatter plots.",
      columns: currentDashboard.schemaProfile.numericColumns
    },
    {
      key: "categorical",
      label: "Categorical Columns",
      description: "Use these for comparisons, rankings, and grouped bar charts.",
      columns: currentDashboard.schemaProfile.categoricalColumns
    },
    {
      key: "date",
      label: "Date Columns",
      description: "Use these for timelines, monthly rollups, and trend analysis.",
      columns: currentDashboard.schemaProfile.dateColumns
    },
    {
      key: "boolean",
      label: "Boolean Columns",
      description: "Use these for yes/no splits, filters, and quick segment counts.",
      columns: currentDashboard.schemaProfile.booleanColumns
    }
  ] as const;

  return (
    <div className="space-y-5">
      <div className="glass-card p-5 sm:p-6">
        <div className="space-y-3">
          <span className="inline-flex rounded-full bg-amber-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-700">
            Next Visuals
          </span>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-ink sm:text-xl">
                {currentDashboard.dataset.name}
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                Review the active sheet structure and use the suggested chart combinations below to
                decide what to build next.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:flex-nowrap lg:justify-end">
              <select
                value={currentDashboard.activeSheet.name}
                onChange={(event) => setActiveSheet(event.target.value)}
                className="min-w-[220px] rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 outline-none"
              >
                {currentDashboard.dataset.sheets.map((sheet) => (
                  <option key={sheet.name} value={sheet.name} disabled={sheet.status !== "ready"}>
                    {sheet.name} {sheet.status !== "ready" ? `(${sheet.status})` : ""}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setRefreshKey((value) => value + 1)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-slate-300"
              >
                <RefreshCcw className="h-4 w-4" />
                Refresh
              </button>

              <Link
                to={`/dashboard/${datasetId}`}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                <LayoutDashboard className="h-4 w-4" />
                Back to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="glass-card p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            Active Sheet
          </p>
          <p className="mt-2 text-lg font-bold text-ink">{currentDashboard.activeSheet.name}</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Ready for schema-based visual recommendations.
          </p>
        </div>

        <div className="glass-card p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            Sheet Size
          </p>
          <p className="mt-2 text-lg font-bold text-ink">
            {formatCompactValue(rowCount)} rows / {formatCompactValue(columnCount)} columns
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Enough structure is already detected to guide chart selection.
          </p>
        </div>

        <div className="glass-card p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
            Recommended Charts
          </p>
          <p className="mt-2 text-lg font-bold text-ink">{chartIdeas.length} suggestions</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            These combinations are based on the detected numeric, category, and date fields.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
            <Lightbulb className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
              Recommended Chart Ideas
            </p>
            <p className="text-sm text-slate-500">
              Start with these visual patterns before building custom charts from the same sheet.
            </p>
          </div>
        </div>

        {chartIdeas.length ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {chartIdeas.map((idea) => (
              <div key={idea.id} className="glass-card p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                      {idea.chartType}
                    </p>
                    <h3 className="mt-2 text-xl font-bold text-ink">{idea.title}</h3>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                    {idea.columns.length} column{idea.columns.length === 1 ? "" : "s"}
                  </span>
                </div>

                <p className="mt-4 text-sm leading-7 text-slate-600">{idea.description}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {idea.columns.map((column) => (
                    <span
                      key={column}
                      className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      {formatLabel(column)}
                    </span>
                  ))}
                </div>

                <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                  {idea.value}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="glass-card p-6">
            <p className="text-lg font-bold text-ink">No strong chart combinations detected yet.</p>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Try a sheet with clearer numeric, category, or date fields to unlock more chart
              suggestions.
            </p>
          </div>
        )}
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="glass-card p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
            Column Groups
          </p>
          <div className="mt-4 space-y-4">
            {columnGroups.map((group) => (
              <div key={group.key} className="rounded-3xl border border-slate-200 bg-white/80 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-bold text-ink">{group.label}</p>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] ${columnGroupStyles[group.key]}`}
                  >
                    {group.columns.length}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-500">{group.description}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {group.columns.length ? (
                    group.columns.map((column) => (
                      <span
                        key={column}
                        className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600"
                      >
                        {formatLabel(column)}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-slate-400">None detected on this sheet.</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
            All Columns
          </p>
          <div className="subtle-scrollbar mt-4 grid max-h-[620px] gap-3 overflow-y-auto pr-1">
            {currentDashboard.schemaProfile.columns.map((column) => {
              const samplePreview = column.sampleValues
                .filter((value) => value !== null && value !== "")
                .slice(0, 2)
                .map((value) => String(value))
                .join(" | ");

              return (
                <div key={column.name} className="rounded-3xl border border-slate-200 bg-white/80 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-ink">{formatLabel(column.name)}</p>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                      {inferredTypeLabels[column.inferredType] || formatLabel(column.inferredType)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {column.uniqueCount} unique value{column.uniqueCount === 1 ? "" : "s"} /{" "}
                    {column.nullCount} null{column.nullCount === 1 ? "" : "s"}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {samplePreview ? `Sample values: ${samplePreview}` : "No sample values available."}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
