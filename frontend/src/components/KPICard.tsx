import { KPI } from "../types";
import { formatCompactValue } from "../utils/format";

type KPICardProps = {
  kpi: KPI;
};

export function KPICard({ kpi }: KPICardProps) {
  return (
    <div className="glass-card transition-transform duration-300 hover:-translate-y-1">
      <div className="p-6">
        <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
          {kpi.label}
        </p>
        <p className="mt-3 text-3xl font-extrabold text-ink">
          {formatCompactValue(kpi.value)}
        </p>
        {kpi.trend ? (
          <p
            className={`mt-2 text-sm font-medium ${
              kpi.trend.direction === "up"
                ? "text-emerald-600"
                : kpi.trend.direction === "down"
                  ? "text-rose-500"
                  : "text-slate-500"
            }`}
          >
            {kpi.trend.direction} {kpi.trend.value}%
          </p>
        ) : null}
      </div>
    </div>
  );
}
