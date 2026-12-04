import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Briefcase, Gift, Hourglass, Info, MessageSquareReply, Send, Timer, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { KpiCard } from "@/components/ui/KpiCard";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { FunnelChart } from "@/components/charts/FunnelChart";
import { StatusDonut } from "@/components/charts/StatusDonut";
import { TrendChart } from "@/components/charts/TrendChart";
import { usePageTitle } from "@/hooks/useHooks";
import {
  funnelStages,
  hasSubmissionDates,
  personalMetrics,
  searchInsights,
  stateDistribution,
  timelineSeries,
  weeksSinceFirstSubmission,
  type SourceRow,
} from "@/lib/analytics";
import { OUTCOMES, STAGES, STAGE_META, STATE_META, currentState, type CurrentState } from "@/lib/constants";
import { useStore } from "@/store/StoreContext";

const PERIODS = [
  { value: "30", label: "30D" },
  { value: "90", label: "90D" },
  { value: "182", label: "6M" },
  { value: "365", label: "12M" },
  { value: "all", label: "All" },
];

export default function Analytics() {
  usePageTitle("Analytics");
  const { data } = useStore();
  const navigate = useNavigate();
  const [period, setPeriod] = useState("90");
  const apps = data.applications;
  // Weeks shown per period: 30D ≈ 5, 90D ≈ 13, 6M ≈ 26, 12M = 52, All = back to the first submission.
  const weeks = period === "all" ? weeksSinceFirstSubmission(apps) : Math.ceil(Number(period) / 7);
  const metrics = useMemo(() => personalMetrics(data), [data]);
  const datesEntered = useMemo(() => hasSubmissionDates(apps), [apps]);
  const trend = useMemo(() => timelineSeries(apps, weeks), [apps, weeks]);
  const donut = useMemo(() => stateDistribution(apps), [apps]);
  const funnel = useMemo(() => funnelStages(apps), [apps]);
  const insights = useMemo(() => searchInsights(apps), [apps]);
  const pct = (rate: number | null) => (rate === null ? "—" : `${Math.round(rate * 100)}%`);

  const byState = useMemo(() => {
    const rows: Array<{ key: CurrentState | "submitted"; label: string; dot: string }> = [
      { key: "submitted", label: "Submitted", dot: STAGE_META.awaiting_response.dot },
      ...STAGES.map((s) => ({ key: s, label: STAGE_META[s].label, dot: STAGE_META[s].dot })),
      ...OUTCOMES.map((o) => ({ key: o, label: STATE_META[o].label, dot: STATE_META[o].dot })),
    ];
    return rows
      .map((row) => ({
        ...row,
        count: apps.filter((a) =>
          row.key === "submitted" ? a.status === "submitted" : currentState(a) === row.key,
        ).length,
      }))
      .filter((row) => row.count > 0);
  }, [apps]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-gray-900">Analytics</h1>
          <p className="mt-1 text-[13px] text-gray-500">The real numbers from your job search — nothing estimated</p>
        </div>
        {datesEntered && (
          <SegmentedControl layoutId="analytics-period" value={period} onChange={setPeriod} options={PERIODS} />
        )}
      </div>

      {!datesEntered && apps.length > 0 && (
        <Card className="flex items-start gap-3 border-amber-200/80 bg-amber-50/60 p-4">
          <Info className="mt-0.5 size-4.5 shrink-0 text-amber-600" />
          <div>
            <p className="text-[13.5px] font-semibold text-amber-800">Submission dates not recorded yet</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-amber-700/90">
              Time-based charts need the date you sent each application. Record them and the timeline will fill in —
              everything else below is already accurate.
            </p>
          </div>
        </Card>
      )}

      {/* Headline metrics */}
      <Stagger className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <KpiCard label="All applications" value={metrics.tracked} hint="All time" icon={Briefcase} />
        </StaggerItem>
        <StaggerItem>
          <KpiCard label="Submitted" value={metrics.submitted} hint="Confirmed sent" icon={Send} iconTint="bg-cobalt-50 text-cobalt-600" />
        </StaggerItem>
        <StaggerItem>
          <KpiCard label="Awaiting response" value={metrics.awaitingResponse} hint="No reply recorded yet" icon={Hourglass} iconTint="bg-amber-50 text-amber-600" />
        </StaggerItem>
        <StaggerItem>
          <KpiCard label="Offers" value={metrics.offers} hint="All time" icon={Gift} iconTint="bg-emerald-50 text-emerald-600" />
        </StaggerItem>
      </Stagger>

      {/* Insights */}
      {insights.submitted > 0 && (
        <Card>
          <CardHeader title="Insights" description="How employers are responding, from what you've recorded" />
          <CardContent className="pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <InsightTile
                icon={MessageSquareReply}
                label="Response rate"
                value={pct(insights.responseRate)}
                sub={`${insights.responded} of ${insights.submitted} submitted got a reply (incl. rejections)`}
              />
              <InsightTile
                icon={Users}
                label="Interview rate"
                value={pct(insights.interviewRate)}
                sub={`${insights.reachedInterview} of ${insights.submitted} reached an interview`}
              />
              <InsightTile
                icon={Timer}
                label="Typical time to reply"
                value={insights.medianDaysToResponse === null ? "—" : `${insights.medianDaysToResponse} d`}
                sub={
                  insights.timedResponses === 0
                    ? "Needs a submission date and a recorded reply"
                    : `Median of ${insights.timedResponses} ${insights.timedResponses === 1 ? "reply" : "replies"}`
                }
              />
            </div>

            {insights.bySource.length > 0 && <BreakdownTable title="By source" column="Source" rows={insights.bySource} />}
            {insights.byResume.length > 0 && <BreakdownTable title="By CV version" column="CV version" rows={insights.byResume} />}
          </CardContent>
        </Card>
      )}

      {/* Timeline + donut */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Submission timeline"
            description={datesEntered ? "Applications sent and responses received, by week" : "Available once submission dates are recorded"}
          />
          <CardContent className="pt-3">
            {datesEntered ? (
              <TrendChart
                data={trend}
                series={[
                  { key: "applications", name: "Applications", color: STAGE_META.awaiting_response.hex },
                  { key: "responses", name: "Responses", color: STAGE_META.offer.hex },
                ]}
              />
            ) : (
              <div className="flex flex-col items-center py-14 text-center">
                <Send className="size-8 text-gray-300" strokeWidth={1.5} />
                <p className="mt-3 text-[13px] font-medium text-gray-500">No historical data yet</p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-gray-400">
                  Add the date you sent each application — open an application and use “Record update”, or the
                  “Add date” action in the applications list.
                </p>
                <Button variant="secondary" size="sm" className="mt-4" onClick={() => navigate("/applications")}>
                  Go to applications
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Status breakdown" description="Distribution of current states" />
          <CardContent className="pt-3">
            {donut.length === 0 ? (
              <p className="py-16 text-center text-[13px] text-gray-400">No data yet</p>
            ) : (
              <StatusDonut data={donut} centerLabel="Applications" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Funnel + by-state */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="Conversion funnel" description="How far applications have progressed" />
          <CardContent className="pt-4">
            <FunnelChart stages={funnel.map((s) => ({ id: s.id, label: s.label, count: s.count, color: s.color }))} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Applications by state" description="Current standing of every application" />
          <CardContent className="pt-4">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-gray-200 text-[11.5px] font-semibold uppercase tracking-wider text-gray-400">
                    <th scope="col" className="pb-3 pr-4">State</th>
                    <th scope="col" className="pb-3 pr-4 text-right">Applications</th>
                    <th scope="col" className="pb-3 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {byState.map((row) => (
                    <tr key={row.key} className="transition-colors hover:bg-gray-50/70">
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center gap-2 font-semibold text-gray-800">
                          <span className={`size-2 rounded-full ${row.dot}`} />
                          {row.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums text-gray-700">{row.count}</td>
                      <td className="py-3 text-right tabular-nums text-gray-500">
                        {apps.length > 0 ? Math.round((row.count / apps.length) * 100) : 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function InsightTile({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Send;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200/80 bg-gray-50/50 p-4">
      <p className="flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-gray-400">
        <Icon className="size-3.5" />
        {label}
      </p>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-gray-900">{value}</p>
      <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{sub}</p>
    </div>
  );
}

function BreakdownTable({ title, column, rows }: { title: string; column: string; rows: SourceRow[] }) {
  const pct = (rate: number) => `${Math.round(rate * 100)}%`;
  return (
    <div className="mt-5 overflow-x-auto">
      <table className="w-full min-w-[420px] text-left text-[13px]">
        <caption className="mb-2 text-left text-[11.5px] font-semibold uppercase tracking-wider text-gray-400">{title}</caption>
        <thead>
          <tr className="border-b border-gray-200 text-[11.5px] font-semibold uppercase tracking-wider text-gray-400">
            <th scope="col" className="pb-2.5 pr-4">{column}</th>
            <th scope="col" className="pb-2.5 pr-4 text-right">Submitted</th>
            <th scope="col" className="pb-2.5 pr-4 text-right">Replies</th>
            <th scope="col" className="pb-2.5 text-right">Interviews</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((row) => (
            <tr key={row.source}>
              <td className={`py-2.5 pr-4 font-medium ${row.source === "Not recorded" ? "text-gray-400" : "text-gray-800"}`}>{row.source}</td>
              <td className="py-2.5 pr-4 text-right tabular-nums text-gray-700">{row.submitted}</td>
              <td className="py-2.5 pr-4 text-right tabular-nums text-gray-700">
                {row.responses}
                <span className="ml-1.5 text-gray-400">{pct(row.responses / row.submitted)}</span>
              </td>
              <td className="py-2.5 text-right tabular-nums text-gray-700">{row.interviews}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
