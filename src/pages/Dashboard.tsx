import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { fi } from "date-fns/locale";
import {
  ArrowRight,
  BellRing,
  Briefcase,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  Clock,
  Gift,
  Hourglass,
  Inbox,
  Plus,
  Send,
  StickyNote,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { KpiCard } from "@/components/ui/KpiCard";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { FunnelChart } from "@/components/charts/FunnelChart";
import { StatusDonut } from "@/components/charts/StatusDonut";
import { TrendChart } from "@/components/charts/TrendChart";
import { ResponseTrackingCard } from "@/components/dashboard/ResponseTrackingCard";
import { FollowUpsSummaryCard } from "@/components/dashboard/FollowUpsSummaryCard";
import { BackupReminder } from "@/components/dashboard/BackupReminder";
import { ApplyQueueCard } from "@/components/dashboard/ApplyQueueCard";
import { WeeklyGoalCard } from "@/components/dashboard/WeeklyGoalCard";
import { isToApply } from "@/lib/deadlines";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { usePageTitle } from "@/hooks/useHooks";
import {
  activityFeed,
  countDue,
  funnelStages,
  hasSubmissionDates,
  personalMetrics,
  stateDistribution,
  timelineSeries,
  upcomingSchedule,
} from "@/lib/analytics";
import { STAGE_META } from "@/lib/constants";
import { cn, daysFromNow, firstName, relativeDays } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

const ACTIVITY_ICONS = {
  submitted: Send,
  stage: ArrowRight,
  outcome: Target,
  response: Inbox,
  interview: CalendarDays,
  note: StickyNote,
} as const;

export default function Dashboard() {
  usePageTitle("Dashboard");
  const { data } = useStore();
  const navigate = useNavigate();
  const [addOpen, setAddOpen] = useState(false);

  const apps = data.applications;
  const metrics = useMemo(() => personalMetrics(data), [data]);
  const datesEntered = useMemo(() => hasSubmissionDates(apps), [apps]);
  const trend = useMemo(() => timelineSeries(apps, 12), [apps]);
  const donut = useMemo(() => stateDistribution(apps), [apps]);
  const funnel = useMemo(() => funnelStages(apps), [apps]);
  const schedule = useMemo(() => upcomingSchedule(data, 6), [data]);
  const activity = useMemo(() => activityFeed(data, 7), [data]);

  const dueCount = countDue(data.followUps);
  const hasQueue = apps.some(isToApply);

  const summary = useMemo(() => {
    const parts: ReactNode[] = [];
    if (metrics.submitted > 0) {
      parts.push(
        <>
          <strong className="font-semibold text-gray-800">{metrics.submitted}</strong>{" "}
          {metrics.submitted === 1 ? "application" : "applications"} submitted
        </>,
      );
    }
    if (metrics.tracked > metrics.submitted) {
      parts.push(
        <>
          <strong className="font-semibold text-gray-800">{metrics.tracked - metrics.submitted}</strong> not sent yet
        </>,
      );
    }
    if (metrics.awaitingResponse > 0) {
      parts.push(
        <>
          <strong className="font-semibold text-gray-800">{metrics.awaitingResponse}</strong> awaiting a response
        </>,
      );
    }
    if (metrics.interviewsScheduled > 0) {
      parts.push(
        <>
          <strong className="font-semibold text-gray-800">{metrics.interviewsScheduled}</strong>{" "}
          {metrics.interviewsScheduled === 1 ? "interview" : "interviews"} coming up
        </>,
      );
    }
    if (metrics.offers > 0) {
      parts.push(
        <>
          <strong className="font-semibold text-emerald-600">{metrics.offers}</strong>{" "}
          {metrics.offers === 1 ? "offer" : "offers"} received
        </>,
      );
    }
    return parts;
  }, [metrics]);

  return (
    <div className="space-y-6">
      {/* ── Welcome header ─────────────────────────────── */}
      <Stagger className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <StaggerItem>
          <p className="text-[13px] font-medium capitalize text-gray-500">
            {format(new Date(), "EEEE d. MMMM yyyy", { locale: fi })}
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-tight text-gray-900 sm:text-[30px]">
            Welcome back, {firstName(data.profile.name)}
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-gray-500">
            {summary.length > 0 ? (
              <>
                You have {summary.map((part, i) => (
                  <span key={i}>
                    {i > 0 && (i === summary.length - 1 ? " and " : ", ")}
                    {part}
                  </span>
                ))}
                .
              </>
            ) : (
              "Your pipeline is empty — add your first application to get started."
            )}
            {dueCount > 0 && (
              <>
                {" "}
                <strong className="font-semibold text-amber-600">{dueCount}</strong> follow-up
                {dueCount === 1 ? "" : "s"} need attention.
              </>
            )}
          </p>
        </StaggerItem>
        <StaggerItem className="flex shrink-0 gap-2">
          <Button variant="secondary" onClick={() => navigate("/analytics")}>
            <Target className="size-4" />
            View analytics
          </Button>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="size-4" />
            New application
          </Button>
        </StaggerItem>
      </Stagger>

      <BackupReminder />

      {/* ── KPI cards ──────────────────────────────────── */}
      <Stagger className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem>
          <KpiCard label="All applications" value={metrics.tracked} hint="In your pipeline" icon={Briefcase} />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Awaiting responses"
            value={metrics.awaitingResponse}
            hint={datesEntered ? undefined : "Submission dates not recorded yet"}
            icon={Hourglass}
            iconTint="bg-amber-50 text-amber-600"
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard label="Interviews scheduled" value={metrics.interviewsScheduled} hint="Upcoming" icon={CalendarDays} iconTint="bg-violet-50 text-violet-600" />
        </StaggerItem>
        <StaggerItem>
          <KpiCard label="Offers received" value={metrics.offers} hint="All time" icon={Gift} iconTint="bg-emerald-50 text-emerald-600" />
        </StaggerItem>
      </Stagger>

      {/* ── Charts row ─────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Submission timeline"
            description={
              datesEntered
                ? "Applications sent and responses received, by week"
                : "Weekly view once submission dates are recorded"
            }
            action={
              <button
                onClick={() => navigate("/analytics")}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-cobalt-600 transition hover:text-cobalt-700"
              >
                Details <ChevronRight className="size-3.5" />
              </button>
            }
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
              <div className="flex flex-col items-center py-12 text-center">
                <Send className="size-8 text-gray-300" strokeWidth={1.5} />
                <p className="mt-3 text-[13px] font-medium text-gray-500">No submission dates yet</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-gray-400">
                  Add the date you sent each application and your timeline will build itself here.
                </p>
                <Button variant="secondary" size="sm" className="mt-4" onClick={() => navigate("/applications")}>
                  Add submission dates
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Status distribution" description="Where your applications stand" />
          <CardContent className="pt-3">
            {donut.length === 0 ? (
              <p className="py-16 text-center text-[13px] text-gray-400">No applications yet</p>
            ) : (
              <StatusDonut data={donut} centerLabel="Applications" />
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Weekly pace + postings still to send ───────── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <WeeklyGoalCard />
        <div className="xl:col-span-2">{hasQueue ? <ApplyQueueCard /> : <ResponseTrackingCard />}</div>
      </div>

      {/* ── Response tracking ─────────────────────────── */}
      {hasQueue && (
        <Stagger>
          <StaggerItem>
            <ResponseTrackingCard />
          </StaggerItem>
        </Stagger>
      )}

      {/* ── Follow-up summary ─────────────────────────── */}
      <Stagger>
        <StaggerItem>
          <FollowUpsSummaryCard />
        </StaggerItem>
      </Stagger>

      {/* ── Pipeline / Upcoming / Activity ─────────────── */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader
            title="Pipeline"
            description="Click a stage to filter applications"
          />
          <CardContent className="pt-4">
            <FunnelChart
              stages={funnel.map((s) => ({ id: s.id, label: s.label, count: s.count, color: s.color }))}
              onStageClick={(id) => navigate(`/applications?stage=${id === "awaiting_response" ? "submitted" : id}`)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Upcoming"
            description="Interviews, follow-ups and deadlines"
            action={
              <button
                onClick={() => navigate("/interviews")}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-cobalt-600 transition hover:text-cobalt-700"
              >
                All <ChevronRight className="size-3.5" />
              </button>
            }
          />
          <CardContent className="pt-3">
            {schedule.length === 0 ? (
              <div className="flex flex-col items-center py-10 text-center">
                <CalendarDays className="size-8 text-gray-300" strokeWidth={1.5} />
                <p className="mt-3 text-[13px] font-medium text-gray-500">Nothing scheduled</p>
                <p className="mt-1 text-xs text-gray-400">
                  Interview invitations and follow-up reminders will appear here.
                </p>
              </div>
            ) : (
              <ul className="space-y-1">
                {schedule.map((item) => {
                  const days = daysFromNow(item.at);
                  const isInterview = item.kind === "interview";
                  const isDeadline = item.kind === "deadline";
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => navigate(item.application ? `/applications/${item.application.id}` : "/interviews")}
                        className="group flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-gray-50"
                      >
                        <span
                          className={cn(
                            "grid size-9 shrink-0 place-items-center rounded-[10px]",
                            isInterview
                              ? "bg-violet-50 text-violet-600"
                              : isDeadline
                                ? "bg-cobalt-50 text-cobalt-600"
                                : "bg-amber-50 text-amber-600",
                          )}
                        >
                          {isInterview ? (
                            <CalendarDays className="size-4" />
                          ) : isDeadline ? (
                            <CalendarClock className="size-4" />
                          ) : (
                            <BellRing className="size-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium text-gray-800">{item.title}</span>
                          <span className="block text-xs text-gray-400">
                            {isInterview ? item.stage : isDeadline ? "Application deadline" : "Follow-up"} · {item.application?.position}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                            days < 0
                              ? "bg-red-50 text-red-600"
                              : days === 0
                                ? "bg-amber-50 text-amber-700"
                                : "bg-gray-100 text-gray-500",
                          )}
                        >
                          {relativeDays(item.at)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Recent activity" description="Updates you've recorded" />
          <CardContent className="pt-3">
            {activity.length === 0 ? (
              <div className="flex flex-col items-center py-10 text-center">
                <StickyNote className="size-8 text-gray-300" strokeWidth={1.5} />
                <p className="mt-3 text-[13px] font-medium text-gray-500">No activity yet</p>
                <p className="mt-1 text-xs text-gray-400">
                  Stage changes, responses and notes you record will show up here.
                </p>
              </div>
            ) : (
              <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[15px] before:top-2 before:w-px before:bg-gray-200">
                {activity.map((event) => {
                  const Icon = ACTIVITY_ICONS[event.kind] ?? ArrowRight;
                  return (
                    <li key={event.id} className="relative flex gap-3">
                      <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-lg bg-gray-100 text-gray-500 ring-4 ring-surface">
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <button
                          onClick={() => event.application && navigate(`/applications/${event.application.id}`)}
                          className="block truncate text-[13px] font-medium text-gray-800 transition hover:text-cobalt-700"
                        >
                          {event.label}
                        </button>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-400">
                          {event.detail && <span className="truncate">{event.detail}</span>}
                          {event.detail && <span>·</span>}
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3" />
                            {relativeDays(event.at)}
                          </span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <ApplicationForm open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  );
}
