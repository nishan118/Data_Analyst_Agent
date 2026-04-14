import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { ChartConfig } from "../types";
import { formatCompactValue, formatLabel, formatPercentValue } from "../utils/format";

type ChartRendererProps = {
  chart: ChartConfig;
  compact?: boolean;
};

const SERIES_COLORS = ["#2563eb", "#0f766e", "#f97316", "#7c3aed"];

function formatChartMetric(chart: ChartConfig, value: number | string) {
  if (chart.meta?.valueFormat === "percent") {
    return formatPercentValue(value);
  }

  return formatCompactValue(value);
}

export function ChartRenderer({ chart, compact = false }: ChartRendererProps) {
  const height = compact ? 240 : 300;
  const firstYKey = chart.yKeys?.[0] || chart.valueKey || "value";
  const xKey = chart.xKey || chart.categoryKey || "label";
  const yKeys = chart.yKeys?.length ? chart.yKeys : [firstYKey];
  const showLegend = yKeys.length > 1;
  const showBrush = chart.series.length > 8 && chart.type !== "scatter";
  const lens = chart.meta?.lens;

  return (
    <div
      className={
        compact
          ? "h-full overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-[0_18px_45px_-28px_rgba(15,23,42,0.28)]"
          : "glass-card h-full"
      }
    >
      <div className={compact ? "border-b border-slate-100 px-5 py-4" : "border-b border-slate-100 px-6 py-5"}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className={compact ? "text-base font-bold text-ink" : "text-lg font-bold text-ink"}>
              {chart.title}
            </h3>
            {chart.meta?.description ? (
              <p className={compact ? "mt-1 text-xs leading-5 text-slate-500" : "mt-1 text-sm text-slate-500"}>
                {chart.meta.description}
              </p>
            ) : null}
            {chart.meta?.businessQuestion ? (
              <p className="mt-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                {chart.meta.businessQuestion}
              </p>
            ) : null}
          </div>

          {lens ? (
            <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-600">
              {lens}
            </span>
          ) : null}
        </div>
      </div>

      <div className={compact ? "p-4 sm:p-5" : "p-4 sm:p-5"}>
        <div className="min-w-0" style={{ width: "100%", height }}>
          <ResponsiveContainer>
            {chart.type === "line" ? (
              <LineChart data={chart.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={xKey} tick={{ fill: "#64748b", fontSize: 12 }} />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  tickFormatter={(value) => formatChartMetric(chart, Number(value))}
                />
                <Tooltip
                  formatter={(value) => formatChartMetric(chart, Number(value))}
                  labelFormatter={(label) => formatLabel(String(label))}
                />
                {showLegend ? <Legend /> : null}
                {yKeys.map((key, index) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={formatLabel(key)}
                    stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
                    strokeWidth={3}
                    dot={false}
                    activeDot={{ r: 5 }}
                  />
                ))}
                {showBrush ? <Brush dataKey={xKey} height={24} stroke="#94a3b8" /> : null}
              </LineChart>
            ) : chart.type === "area" ? (
              <AreaChart data={chart.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={xKey} tick={{ fill: "#64748b", fontSize: 12 }} />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  tickFormatter={(value) => formatChartMetric(chart, Number(value))}
                />
                <Tooltip
                  formatter={(value) => formatChartMetric(chart, Number(value))}
                  labelFormatter={(label) => formatLabel(String(label))}
                />
                {showLegend ? <Legend /> : null}
                {yKeys.map((key, index) => (
                  <Area
                    key={key}
                    type="monotone"
                    dataKey={key}
                    name={formatLabel(key)}
                    stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
                    fill={SERIES_COLORS[index % SERIES_COLORS.length]}
                    fillOpacity={0.18}
                    strokeWidth={3}
                  />
                ))}
                {showBrush ? <Brush dataKey={xKey} height={24} stroke="#94a3b8" /> : null}
              </AreaChart>
            ) : chart.type === "scatter" ? (
              <ScatterChart>
                <CartesianGrid stroke="#e2e8f0" />
                <XAxis
                  dataKey={xKey}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  name={formatLabel(xKey)}
                  tickFormatter={(value) => formatChartMetric(chart, Number(value))}
                />
                <YAxis
                  dataKey={firstYKey}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  name={formatLabel(firstYKey)}
                  tickFormatter={(value) => formatChartMetric(chart, Number(value))}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  formatter={(value) => formatChartMetric(chart, Number(value))}
                  labelFormatter={(label) => String(label)}
                />
                <Scatter data={chart.series} fill="#2563eb" />
              </ScatterChart>
            ) : (
              <BarChart data={chart.series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey={xKey} tick={{ fill: "#64748b", fontSize: 12 }} />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  tickFormatter={(value) => formatChartMetric(chart, Number(value))}
                />
                <Tooltip
                  formatter={(value) => formatChartMetric(chart, Number(value))}
                  labelFormatter={(label) => formatLabel(String(label))}
                />
                {showLegend ? <Legend /> : null}
                {yKeys.map((key, index) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    name={formatLabel(key)}
                    fill={
                      chart.type === "histogram"
                        ? "#f97316"
                        : SERIES_COLORS[index % SERIES_COLORS.length]
                    }
                    radius={[8, 8, 0, 0]}
                  />
                ))}
                {showBrush ? <Brush dataKey={xKey} height={24} stroke="#94a3b8" /> : null}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {chart.meta?.takeaway ? (
          <div className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
            <span className="font-semibold text-slate-700">Takeaway:</span> {chart.meta.takeaway}
          </div>
        ) : null}
      </div>
    </div>
  );
}
