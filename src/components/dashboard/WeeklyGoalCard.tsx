import { useMemo } from "react";
import { Flame, Minus, Plus, Target } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { weeklyProgress } from "@/lib/report";
import { cn, fmtDateShort } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

export const MAX_WEEKLY_GOAL = 50;
const BAR_MAX_PX = 48;

/** Applications sent this week against an optional weekly goal. */
export function WeeklyGoalCard() {
  const { data, updateSettings } = useStore();
  const goal = data.settings.weeklyGoal;
  const progress = useMemo(() => weeklyProgress(data.applications, goal), [data.applications, goal]);
  const max = Math.max(1, progress.goal ?? 0, ...progress.history.map((h) => h.count));
  const setGoal = (n: number) => updateSettings({ weeklyGoal: Math.min(MAX_WEEKLY_GOAL, Math.max(0, n)) });
  const reached = progress.goal !== null && progress.thisWeek >= progress.goal;

  return (
    <Card className="h-full">
      <CardHeader
        title="This week"
        description="Applications sent, by submission date"
        action={
          <div className="flex items-center gap-1" role="group" aria-label="Weekly goal">
            <button
              onClick={() => setGoal((goal ?? 0) - 1)}
              disabled={!goal}
              aria-label="Lower weekly goal"
              className="grid size-7 place-items-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40"
            >
              <Minus className="size-3.5" />
            </button>
            <span className="min-w-[52px] text-center text-xs font-medium text-gray-500">
              {goal ? `Goal ${goal}` : "No goal"}
            </span>
            <button
              onClick={() => setGoal((goal ?? 0) + 1)}
              aria-label="Raise weekly goal"
              className="grid size-7 place-items-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        }
      />
      <CardContent className="pt-3">
        <div className="flex items-end gap-2">
          <span className="text-[34px] font-semibold leading-none tracking-tight text-gray-900 tabular-nums">{progress.thisWeek}</span>
          {progress.goal !== null && <span className="pb-1 text-sm text-gray-400">/ {progress.goal}</span>}
          {reached && (
            <span className="mb-1 ml-1 inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              <Target className="size-3" /> Goal reached
            </span>
          )}
        </div>
        {progress.goal !== null && (
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.goal}
            aria-valuenow={progress.thisWeek}
          >
            <div
              className={cn("h-full rounded-full transition-all", reached ? "bg-emerald-500" : "bg-cobalt-500")}
              style={{ width: `${Math.min(100, (progress.thisWeek / progress.goal) * 100)}%` }}
            />
          </div>
        )}
        <p className="mt-2 flex items-center gap-1 text-xs text-gray-400">
          {progress.goal === null ? (
            "Set a weekly goal with + to track your pace."
          ) : progress.streak > 0 ? (
            <>
              <Flame className="size-3.5 text-orange-500" />
              Goal met {progress.streak} {progress.streak === 1 ? "week" : "weeks"} in a row
            </>
          ) : (
            `${Math.max(0, progress.goal - progress.thisWeek)} to go this week`
          )}
        </p>

        <div className="mt-4 flex items-end gap-1.5" aria-label="Applications sent in the last 8 weeks">
          {progress.history.map((h, i) => {
            const current = i === progress.history.length - 1;
            const met = progress.goal !== null && h.count >= progress.goal;
            return (
              <div key={h.weekStart} className="flex flex-1 flex-col items-center justify-end gap-1" style={{ height: BAR_MAX_PX + 18 }} title={`Week of ${fmtDateShort(h.weekStart)}: ${h.count}`}>
                <div
                  className={cn(
                    "w-full rounded-t-[4px]",
                    h.count === 0 ? "bg-gray-200/70" : met ? "bg-emerald-400" : current ? "bg-cobalt-500" : "bg-cobalt-300",
                  )}
                  style={{ height: h.count === 0 ? 3 : Math.max(6, Math.round((h.count / max) * BAR_MAX_PX)) }}
                />
                <span className={cn("text-[10px] tabular-nums", current ? "font-semibold text-gray-600" : "text-gray-400")}>
                  {fmtDateShort(h.weekStart)}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
