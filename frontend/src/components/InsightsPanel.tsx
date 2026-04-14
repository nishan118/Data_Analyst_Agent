import {
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  TrendingUp
} from "lucide-react";
import { Insight } from "../types";

type InsightsPanelProps = {
  insights: Insight[];
};

function getInsightPresentation(type: Insight["type"]) {
  switch (type) {
    case "trend":
      return {
        icon: TrendingUp,
        label: "Trend",
        badgeClass: "bg-blue-100 text-blue-700",
        cardClass: "border-blue-100 bg-blue-50/60"
      };
    case "anomaly":
      return {
        icon: AlertTriangle,
        label: "Anomaly",
        badgeClass: "bg-amber-100 text-amber-700",
        cardClass: "border-amber-100 bg-amber-50/60"
      };
    case "quality":
      return {
        icon: ShieldCheck,
        label: "Quality",
        badgeClass: "bg-emerald-100 text-emerald-700",
        cardClass: "border-emerald-100 bg-emerald-50/60"
      };
    default:
      return {
        icon: Sparkles,
        label: "Summary",
        badgeClass: "bg-slate-100 text-slate-700",
        cardClass: "border-slate-200 bg-white"
      };
  }
}

export function InsightsPanel({ insights }: InsightsPanelProps) {
  const visibleInsights = insights.filter((insight) => insight.type !== "recommendation");

  return (
    <div className="glass-card p-6 sm:p-7">
      <div className="flex items-center gap-4">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-soft">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
            AI Insights
          </p>
          <h3 className="mt-1 text-2xl font-bold text-ink">
            What stands out in this sheet
          </h3>
        </div>
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {visibleInsights.length ? visibleInsights.map((insight) => {
          const presentation = getInsightPresentation(insight.type);
          const Icon = presentation.icon;

          return (
            <div
              key={insight.id}
              className={`rounded-[24px] border p-5 ${presentation.cardClass}`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl ${presentation.badgeClass}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                    {presentation.label}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-slate-600">
                    {insight.text}
                  </p>
                </div>
              </div>
            </div>
          );
        }) : (
          <div className="rounded-[24px] border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-600">
            No additional AI insight cards are available yet for this sheet. Use the recommendation and chart explorer above for the clearest next actions.
          </div>
        )}
      </div>
    </div>
  );
}
