import { differenceInCalendarWeeks, endOfDay, format, parseISO, startOfWeek, subDays } from "date-fns";
import { OUTCOME_META, STAGE_META, STATE_META, currentState, type CurrentState } from "@/lib/constants";
import { responseDate, timeToResponseDays } from "@/lib/responseTracking";
import { deadlineOf, isToApply } from "@/lib/deadlines";
import type { Application, FollowUp, Interview, StoreData, TimelineEvent } from "@/types";

/* ── Metrics ─────────────────────────────────────────── */

export interface PersonalMetrics {
  tracked: number;
  submitted: number;
  awaitingResponse: number;
  interviewsScheduled: number;
  interviewsCompleted: number;
  offers: number;
  rejections: number;
  withdrawn: number;
  noResponse: number;
}

/** Every number derived strictly from real records — nothing estimated. */
export function personalMetrics(data: Pick<StoreData, "applications" | "interviews">): PersonalMetrics {
  const now = new Date().toISOString();
  const apps = data.applications;
  return {
    tracked: apps.length,
    submitted: apps.filter((a) => a.status === "submitted").length,
    awaitingResponse: apps.filter((a) => currentState(a) === "awaiting_response").length,
    interviewsScheduled: data.interviews.filter((i) => i.outcome === "pending" && i.at >= now).length,
    interviewsCompleted: data.interviews.filter((i) => i.outcome !== "pending" || i.at < now).length,
    offers: apps.filter((a) => a.outcome === "offer").length,
    rejections: apps.filter((a) => a.outcome === "rejected").length,
    withdrawn: apps.filter((a) => a.outcome === "withdrawn").length,
    noResponse: apps.filter((a) => a.outcome === "no_response").length,
  };
}

export interface StateSlice {
  key: CurrentState;
  name: string;
  value: number;
  color: string;
}

export function stateDistribution(apps: Application[]): StateSlice[] {
  const counts = new Map<CurrentState, number>();
  for (const a of apps) {
    const state = currentState(a);
    counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  return (Object.keys(STATE_META) as CurrentState[])
    .map((key) => ({
      key,
      name: STATE_META[key].label,
      value: counts.get(key) ?? 0,
      color: STATE_META[key].hex,
    }))
    .filter((s) => s.value > 0);
}

export interface FunnelStageCount {
  id: CurrentState;
  label: string;
  count: number;
  color: string;
}

/**
 * Furthest stage a submitted application genuinely reached (1–4), or 0.
 * Concluding keeps the stage, so a rejection after an interview still
 * counts as having reached the interview stage.
 */
export function furthestStageOrder(a: Application): number {
  return a.status === "submitted" ? STAGE_META[a.stage].order : 0;
}

/** How far submitted applications have progressed. */
export function funnelStages(apps: Application[]): FunnelStageCount[] {
  const reached = (order: number) => apps.filter((a) => furthestStageOrder(a) >= order).length;
  return [
    {
      id: "awaiting_response",
      // Every submitted application starts here, so this bar is "Submitted".
      label: "Submitted",
      count: apps.filter((a) => a.status === "submitted").length,
      color: STAGE_META.awaiting_response.hex,
    },
    {
      id: "screening",
      label: STAGE_META.screening.label,
      count: reached(STAGE_META.screening.order),
      color: STAGE_META.screening.hex,
    },
    {
      id: "interview",
      label: STAGE_META.interview.label,
      count: reached(STAGE_META.interview.order),
      color: STAGE_META.interview.hex,
    },
    {
      id: "offer",
      label: STAGE_META.offer.label,
      count: apps.filter((a) => a.outcome === "offer").length,
      color: STAGE_META.offer.hex,
    },
  ];
}

/** True once at least one real submission date has been entered. */
export function hasSubmissionDates(apps: Application[]) {
  return apps.some((a) => a.submittedAt !== null);
}

export interface TrendPoint {
  [key: string]: unknown;
  label: string;
  date: string;
  applications: number;
  responses: number;
}

/** Weekly buckets ending today, counted from real submission dates and response events. */
export function timelineSeries(apps: Application[], weeks: number, now = new Date()): TrendPoint[] {
  const buckets: TrendPoint[] = [];
  // One response per application (its first recorded reply), not one per toggle.
  const responses = apps.map(responseDate).filter((d): d is Date => d !== null);
  for (let i = weeks - 1; i >= 0; i--) {
    // Monday 00:00 … Sunday 23:59:59.999 — the whole Sunday belongs to the week.
    const start = subDays(startOfWeek(now, { weekStartsOn: 1 }), i * 7);
    const end = endOfDay(subDays(start, -6));
    buckets.push({
      label: format(start, "d.M"),
      date: format(start, "yyyy-MM-dd"),
      applications: 0,
      responses: 0,
    });
    const b = buckets[buckets.length - 1]!;
    for (const a of apps) {
      if (a.submittedAt) {
        const at = parseISO(a.submittedAt);
        if (at >= start && at <= end) b.applications++;
      }
    }
    b.responses = responses.filter((at) => at >= start && at <= end).length;
  }
  return buckets;
}

/** Weeks the "All" period should span: back to the first submission (4–104 weeks). */
export function weeksSinceFirstSubmission(apps: Application[], now = new Date()): number {
  const dates = apps.map((a) => a.submittedAt).filter((d): d is string => d !== null);
  if (dates.length === 0) return 12;
  const first = parseISO(dates.reduce((min, d) => (d < min ? d : min)));
  const weeks = differenceInCalendarWeeks(now, first, { weekStartsOn: 1 }) + 1;
  return Math.min(Math.max(weeks, 4), 104);
}

/* ── Insights ────────────────────────────────────────── */

export interface SourceRow {
  source: string;
  submitted: number;
  responses: number;
  interviews: number;
}

export interface SearchInsights {
  submitted: number;
  /** Submitted applications with any reply (incl. rejections). */
  responded: number;
  responseRate: number | null;
  reachedInterview: number;
  interviewRate: number | null;
  /** Median calendar days from submission to first reply, where both dates are known. */
  medianDaysToResponse: number | null;
  /** How many applications the median is based on. */
  timedResponses: number;
  bySource: SourceRow[];
  /** Same breakdown by the CV version recorded under "Documents sent"; empty when none recorded. */
  byResume: SourceRow[];
}

/** True when the employer has replied in any recorded way. */
export function hasResponse(a: Application): boolean {
  return (
    a.responseReceived ||
    furthestStageOrder(a) > STAGE_META.awaiting_response.order ||
    a.outcome === "rejected" ||
    a.outcome === "offer"
  );
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

export function searchInsights(apps: Application[]): SearchInsights {
  const submitted = apps.filter((a) => a.status === "submitted");
  const responded = submitted.filter(hasResponse).length;
  const reachedInterview = submitted.filter((a) => furthestStageOrder(a) >= STAGE_META.interview.order).length;
  const days = submitted.map(timeToResponseDays).filter((d): d is number => d !== null);

  const bySource = breakdown(submitted, (a) => a.source);
  const byResume = submitted.some((a) => a.documents?.resume?.trim()) ? breakdown(submitted, (a) => a.documents?.resume) : [];

  const rate = (n: number) => (submitted.length ? n / submitted.length : null);
  return {
    submitted: submitted.length,
    responded,
    responseRate: rate(responded),
    reachedInterview,
    interviewRate: rate(reachedInterview),
    medianDaysToResponse: median(days),
    timedResponses: days.length,
    bySource,
    byResume,
  };
}

const NOT_RECORDED = "Not recorded";

/** Replies and interviews per group (source, CV version…); "Not recorded" last. */
function breakdown(submitted: Application[], keyOf: (a: Application) => string | undefined): SourceRow[] {
  const groups = new Map<string, SourceRow>();
  for (const a of submitted) {
    const source = keyOf(a)?.trim() || NOT_RECORDED;
    const row = groups.get(source) ?? { source, submitted: 0, responses: 0, interviews: 0 };
    row.submitted++;
    if (hasResponse(a)) row.responses++;
    if (furthestStageOrder(a) >= STAGE_META.interview.order) row.interviews++;
    groups.set(source, row);
  }
  return [...groups.values()].sort(
    (a, b) =>
      Number(a.source === NOT_RECORDED) - Number(b.source === NOT_RECORDED) ||
      b.submitted - a.submitted ||
      a.source.localeCompare(b.source),
  );
}

/* ── Schedule & activity ─────────────────────────────── */

export function upcomingSchedule(data: StoreData, limit = 6) {
  const now = new Date();
  const items: Array<{
    id: string;
    at: string;
    kind: "interview" | "followup" | "deadline";
    title: string;
    application?: Application;
    stage?: string;
  }> = [];

  for (const i of data.interviews) {
    if (i.outcome !== "pending" || i.at < now.toISOString()) continue;
    const app = data.applications.find((a) => a.id === i.applicationId);
    if (!app) continue;
    items.push({ id: i.id, at: i.at, kind: "interview", title: `${i.stage} — ${app.company}`, application: app, stage: i.stage });
  }
  for (const f of data.followUps) {
    if (f.done || f.dueAt < format(now, "yyyy-MM-dd")) continue;
    const app = data.applications.find((a) => a.id === f.applicationId);
    if (!app) continue;
    items.push({ id: f.id, at: f.dueAt, kind: "followup", title: `Follow up — ${app.company}`, application: app });
  }
  const today = format(now, "yyyy-MM-dd");
  for (const app of data.applications) {
    if (!isToApply(app)) continue;
    const deadline = deadlineOf(app);
    if (!deadline || deadline < today) continue;
    // Noon, like other date-only records, so it sorts after the day's morning interviews.
    items.push({ id: `deadline_${app.id}`, at: `${deadline}T12:00:00`, kind: "deadline", title: `Apply — ${app.company}`, application: app });
  }

  return items.sort((a, b) => a.at.localeCompare(b.at)).slice(0, limit);
}

export interface ActivityEvent {
  id: string;
  kind: TimelineEvent["kind"] | "note";
  at: string;
  application?: Application;
  label: string;
  detail?: string;
  state?: CurrentState;
}

export function eventTitle(ev: TimelineEvent): string {
  switch (ev.kind) {
    case "submitted":
      return "Application submitted";
    case "stage": {
      const meta = ev.detail ? STATE_META[ev.detail as CurrentState] : null;
      return meta ? `Moved to ${meta.label}` : "Stage updated";
    }
    case "outcome": {
      const meta = ev.detail ? OUTCOME_META[ev.detail as keyof typeof OUTCOME_META] : null;
      return meta ? `Marked as ${meta.label.toLowerCase()}` : "Outcome cleared";
    }
    case "response":
      return ev.detail === "no" ? "Marked as awaiting response" : "Response received";
    case "interview":
      return "Interview recorded";
    case "note":
      return "Note added";
  }
}

/** Real, user-recorded events only — never fabricated. */
export function activityFeed(data: StoreData, limit = 8): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  const now = new Date().toISOString();

  for (const a of data.applications) {
    for (const ev of a.events) {
      events.push({
        id: ev.id,
        kind: ev.kind,
        at: ev.at,
        application: a,
        label: eventTitle(ev),
        detail: a.company,
        state: ev.kind === "stage" || ev.kind === "outcome" ? (ev.detail as CurrentState | undefined) : undefined,
      });
    }
    for (const n of a.notes) {
      events.push({
        id: n.id,
        kind: "note",
        at: n.createdAt,
        application: a,
        label: `Added a note on ${a.company}`,
        detail: n.body.length > 64 ? `${n.body.slice(0, 64)}…` : n.body,
      });
    }
  }

  for (const i of data.interviews) {
    const app = data.applications.find((a) => a.id === i.applicationId);
    if (!app || i.at > now) continue;
    events.push({
      id: i.id,
      kind: "interview",
      at: i.at,
      application: app,
      label: `${i.stage} — ${app.company}`,
      detail: i.outcome === "passed" ? "Passed" : i.outcome === "failed" ? "Did not pass" : undefined,
      state: i.outcome === "failed" ? "rejected" : "interview",
    });
  }

  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

/* ── Lookups ─────────────────────────────────────────── */

export function interviewsFor(interviews: Interview[], applicationId: string) {
  return interviews
    .filter((i) => i.applicationId === applicationId)
    .sort((a, b) => b.at.localeCompare(a.at));
}

export function countUpcoming(interviews: Interview[]) {
  const now = new Date().toISOString();
  return interviews.filter((i) => i.outcome === "pending" && i.at >= now).length;
}

export function countDue(followUps: FollowUp[]) {
  const today = format(new Date(), "yyyy-MM-dd");
  return followUps.filter((f) => !f.done && f.dueAt <= today).length;
}
