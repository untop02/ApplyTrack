import { format, parseISO, startOfWeek, subDays } from "date-fns";
import { OUTCOME_META, STAGE_META, STATE_META, currentState, type CurrentState } from "@/lib/constants";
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

/** How far submitted applications have progressed. */
export function funnelStages(apps: Application[]): FunnelStageCount[] {
  const reached = (a: Application, states: CurrentState[]) => states.includes(currentState(a));
  return [
    {
      id: "awaiting_response",
      label: STAGE_META.awaiting_response.label,
      count: apps.filter((a) => a.status === "submitted").length,
      color: STAGE_META.awaiting_response.hex,
    },
    {
      id: "screening",
      label: STAGE_META.screening.label,
      count: apps.filter((a) => reached(a, ["screening", "interview", "offer"])).length,
      color: STAGE_META.screening.hex,
    },
    {
      id: "interview",
      label: STAGE_META.interview.label,
      count: apps.filter((a) => reached(a, ["interview", "offer"])).length,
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
export function timelineSeries(apps: Application[], weeks: number): TrendPoint[] {
  const now = new Date();
  const buckets: TrendPoint[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const end = subDays(startOfWeek(now, { weekStartsOn: 1 }), i * 7 - 6);
    const start = subDays(end, 6);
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
      for (const ev of a.events) {
        if (ev.kind !== "response") continue;
        const at = parseISO(ev.at);
        if (at >= start && at <= end) b.responses++;
      }
    }
  }
  return buckets;
}

/* ── Schedule & activity ─────────────────────────────── */

export function upcomingSchedule(data: StoreData, limit = 6) {
  const now = new Date();
  const items: Array<{
    id: string;
    at: string;
    kind: "interview" | "followup";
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
