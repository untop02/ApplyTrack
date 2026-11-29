import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { buildFollowUpPlan } from "@/lib/followUpRecommendations";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

/**
 * Compact follow-up summary for the dashboard: counts only — the full
 * recommendations live on the Follow-ups page, which each card links to.
 */
export function FollowUpsSummaryCard() {
  const { data } = useStore();
  const plan = useMemo(() => buildFollowUpPlan(data), [data]);

  const items = [
    { id: "overdue", label: "Overdue", count: plan.counts.overdue, tone: plan.counts.overdue > 0 ? "red" : "muted" },
    { id: "due-today", label: "Due today", count: plan.counts.today, tone: plan.counts.today > 0 ? "amber" : "muted" },
    { id: "upcoming", label: "Upcoming", count: plan.counts.upcoming, tone: "muted" },
  ] as const;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[15px] font-semibold tracking-tight text-gray-900">Follow-ups</p>
          <p className="mt-0.5 text-[13px] text-gray-500">
            Suggested contact timing across your pipeline
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {items.map((item) => (
            <Link
              key={item.id}
              to={`/follow-ups#${item.id}`}
              className={cn(
                "rounded-xl border px-3.5 py-2.5 transition-colors hover:bg-gray-50",
                item.tone === "red" && "border-red-200/80 bg-red-50/50",
                item.tone === "amber" && "border-amber-200/80 bg-amber-50/60",
                item.tone === "muted" && "border-gray-200/80 bg-gray-50/60",
              )}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                {item.label}
              </p>
              <p
                className={cn(
                  "mt-0.5 flex items-center gap-1 text-lg font-semibold tabular-nums",
                  item.tone === "red" && "text-red-600",
                  item.tone === "amber" && "text-amber-700",
                  item.tone === "muted" && "text-gray-900",
                )}
              >
                {item.count}
                <ChevronRight className="size-3.5 text-gray-300" />
              </p>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
