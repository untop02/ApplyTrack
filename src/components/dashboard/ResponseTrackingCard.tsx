import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Archive, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { Avatar } from "@/components/ui/Avatar";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import {
  formatWaitingLabel,
  RESPONSE_HEALTH,
  RESPONSE_HEALTH_THRESHOLDS,
  staleApplications,
  summarizeResponseTracking,
} from "@/lib/responseTracking";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

/**
 * Recruitment intelligence: how long submitted applications have been
 * waiting for an employer response. Every number comes from real records,
 * and the health categories are recommendations only — waiting times never
 * change an application's status or outcome.
 */
export function ResponseTrackingCard() {
  const { data, setOutcome, updateApplication } = useStore();
  const { toast } = useToast();
  const summary = useMemo(() => summarizeResponseTracking(data.applications), [data.applications]);
  const stale = useMemo(() => staleApplications(data.applications), [data.applications]);
  const staleWeeks = Math.floor(RESPONSE_HEALTH_THRESHOLDS.staleMinDays / 7);

  const closeStale = () => {
    const before = stale;
    before.forEach((a) => setOutcome(a.id, "no_response"));
    toast({
      title: `Closed ${before.length} as no response`,
      description: "They stay in your history and analytics; reopen any of them at any time.",
      variant: "info",
      action: { label: "Undo", onClick: () => before.forEach((a) => updateApplication(a.id, a)) },
    });
  };

  return (
    <Card>
      <CardHeader
        title="Response tracking"
        description="Waiting times for submitted applications awaiting an employer response"
        action={
          <Link
            to="/applications"
            className="inline-flex items-center gap-1 text-[13px] font-medium text-cobalt-600 transition hover:text-cobalt-700"
          >
            All applications <ChevronRight className="size-3.5" />
          </Link>
        }
      />
      <CardContent className="grid gap-6 pt-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <MiniStat
              label="Awaiting"
              value={summary.awaitingCount}
              hint="No reaction yet"
            />
            <MiniStat
              label="Average wait"
              value={summary.averageDays === null ? "—" : `${summary.averageDays}d`}
              hint={summary.averageDays === null ? "No dates yet" : "Per dated application"}
            />
            <MiniStat
              label="Needs attention"
              value={summary.needsAttention}
              hint="7+ days waiting"
              warn={summary.needsAttention > 0}
            />
          </div>
          <p className="text-xs text-gray-500">
            <span className="font-medium text-gray-700">{summary.counts.normal} normal</span>
            {" · "}
            {summary.counts.follow_up_suggested} follow-up suggested
            {" · "}
            {summary.counts.long_wait} long wait
          </p>
          {summary.withoutDate > 0 && (
            <p className="text-xs leading-relaxed text-gray-400">
              {summary.withoutDate === 1
                ? "One awaiting application has"
                : `${summary.withoutDate} awaiting applications have`}{" "}
              no recorded submission date — its waiting time starts once the real date is entered.
            </p>
          )}
          {stale.length > 0 && (
            <div className="rounded-xl border border-gray-200/80 bg-gray-50/70 p-3.5">
              <p className="text-[13px] font-medium text-gray-800">
                {stale.length === 1 ? "1 application has" : `${stale.length} applications have`} waited {staleWeeks}+ weeks
                without any reply
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-gray-500">
                {stale.slice(0, 3).map((a) => a.company).join(", ")}
                {stale.length > 3 && ` and ${stale.length - 3} more`}. If you no longer expect an answer, close them as
                No response — your pipeline stays honest and you can reopen any of them.
              </p>
              <Button size="sm" variant="secondary" className="mt-2.5" onClick={closeStale}>
                <Archive className="size-3.5" />
                Close {stale.length === 1 ? "it" : `all ${stale.length}`} as no response
              </Button>
            </div>
          )}
          <p className="text-[11.5px] leading-relaxed text-gray-400">
            These are recommendations, not statuses. Waiting times never change an application's
            state, and a long wait does not necessarily mean rejection.
          </p>
        </div>

        <div className="min-w-0">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Longest waits
          </p>
          {summary.longestWaits.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-200 px-4 py-8 text-center text-[13px] text-gray-400">
              {summary.awaitingCount === 0
                ? "Nothing is waiting for a response right now."
                : "Waiting times appear once submission dates are recorded."}
            </p>
          ) : (
            <ul>
              {summary.longestWaits.map(({ app, days, health }) => {
                const meta = RESPONSE_HEALTH[health];
                return (
                  <li key={app.id}>
                    <Link
                      to={`/applications/${app.id}`}
                      className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-gray-50"
                    >
                      <Avatar name={app.company} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-gray-800 transition-colors group-hover:text-cobalt-700">
                          {app.company}
                        </span>
                        <span className="block truncate text-xs text-gray-400">{app.position}</span>
                      </span>
                      <span
                        title={meta.description}
                        className={cn(
                          "shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap",
                          meta.badge,
                        )}
                      >
                        {formatWaitingLabel(days)}
                      </span>
                      <ChevronRight className="size-3.5 shrink-0 text-gray-300 transition-colors group-hover:text-gray-500" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function MiniStat({
  label,
  value,
  hint,
  warn,
}: {
  label: string;
  value: string | number;
  hint: string;
  warn?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border px-3.5 py-3",
        warn ? "border-amber-200/80 bg-amber-50/60" : "border-gray-200/80 bg-gray-50/60",
      )}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{label}</p>
      <p className={cn("mt-1 text-xl font-semibold tracking-tight", warn ? "text-amber-700" : "text-gray-900")}>
        {value}
      </p>
      <p className="mt-0.5 truncate text-xs text-gray-400">{hint}</p>
    </div>
  );
}
