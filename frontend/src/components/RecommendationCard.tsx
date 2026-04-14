import { ArrowUpRight, ShieldAlert, Target } from "lucide-react";
import { Insight } from "../types";

type RecommendationCardProps = {
  recommendation?: Insight;
};

function getPriorityStyles(priority: Insight["priority"]) {
  switch (priority) {
    case "high":
      return {
        badge: "bg-rose-100 text-rose-700",
        panel: "bg-rose-50 border-rose-100"
      };
    case "medium":
      return {
        badge: "bg-amber-100 text-amber-700",
        panel: "bg-amber-50 border-amber-100"
      };
    default:
      return {
        badge: "bg-emerald-100 text-emerald-700",
        panel: "bg-emerald-50 border-emerald-100"
      };
  }
}

export function RecommendationCard({ recommendation }: RecommendationCardProps) {
  const styles = getPriorityStyles(recommendation?.priority);

  return (
    <div className="glass-card overflow-hidden">
      <div className="border-b border-slate-100 bg-[radial-gradient(circle_at_top_left,rgba(37,99,235,0.12),transparent_38%),linear-gradient(180deg,#ffffff,rgba(248,250,252,0.96))] px-6 py-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-slate-400">
              Recommended Action
            </p>
            <h3 className="mt-2 text-2xl font-bold text-ink">
              {recommendation?.title || "No clear intervention detected yet"}
            </h3>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
              {recommendation?.text ||
                "Once the dashboard identifies a clear opportunity, the highest-impact business recommendation will appear here."}
            </p>
          </div>

          <div className="inline-flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-soft">
            <Target className="h-5 w-5" />
          </div>
        </div>

        {recommendation?.priority ? (
          <div className="mt-4">
            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] ${styles.badge}`}>
              {recommendation.priority} Priority
            </span>
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 px-6 py-6 lg:grid-cols-2">
        <div className={`rounded-[24px] border p-5 ${styles.panel}`}>
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-4 w-4 text-slate-700" />
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
              Why This Matters
            </p>
          </div>
          <div className="mt-4 space-y-3">
            {recommendation?.evidence?.length ? (
              recommendation.evidence.map((item) => (
                <div key={item} className="rounded-2xl bg-white/70 px-4 py-3 text-sm leading-6 text-slate-700">
                  {item}
                </div>
              ))
            ) : (
              <div className="rounded-2xl bg-white/70 px-4 py-3 text-sm leading-6 text-slate-600">
                The current view is balanced, so no urgent corrective action is being flagged.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-[24px] border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <ArrowUpRight className="h-4 w-4 text-slate-700" />
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
              What To Do Next
            </p>
          </div>
          <div className="mt-4 space-y-3">
            {recommendation?.actions?.length ? (
              recommendation.actions.map((item) => (
                <div key={item} className="rounded-2xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
                  {item}
                </div>
              ))
            ) : (
              <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
                Keep tracking the leading segments and use the charts below to validate where to scale next.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
