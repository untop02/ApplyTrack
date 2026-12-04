import { differenceInCalendarDays, isValid, parseISO } from "date-fns";
import type { Application } from "@/types";

/* ── Thresholds ──────────────────────────────────────── */

/**
 * Central, adjustable thresholds for response-health recommendations.
 *
 * These are informational only: they never change an application's status
 * or outcome, and a long wait is not evidence of rejection.
 */
export const RESPONSE_HEALTH_THRESHOLDS = {
  /** 0–6 days since submission. */
  normalMaxDays: 6,
  /** 7–13 days since submission. */
  followUpMaxDays: 13,
  /** 14+ days since submission. */
  longWaitMinDays: 14,
  /** 6+ weeks: offered (never applied automatically) to close as "No response". */
  staleMinDays: 42,
} as const;

export type ResponseHealth = "normal" | "follow_up_suggested" | "long_wait";

export interface ResponseHealthMeta {
  label: string;
  /** Compact label for dense layouts (tables, lists). */
  short: string;
  /** Tinted badge classes, same palette idiom as StateMeta. */
  badge: string;
  /** Short, honest explanation shown alongside the indicator. */
  description: string;
}

export const RESPONSE_HEALTH: Record<ResponseHealth, ResponseHealthMeta> = {
  normal: {
    label: "Normal",
    short: "Normal",
    badge: "bg-gray-100 text-gray-600",
    description: "Within a normal waiting time",
  },
  follow_up_suggested: {
    label: "Follow-up suggested",
    short: "Follow-up",
    badge: "bg-amber-50 text-amber-700",
    description: "A week has passed — a short follow-up is appropriate",
  },
  long_wait: {
    label: "Long wait",
    short: "Long wait",
    badge: "bg-orange-50 text-orange-600",
    description: "Common for many employers — a long wait is not a rejection",
  },
};

/* ── Predicates & maths (pure) ───────────────────────── */

/**
 * True while the employer has not reacted in any recorded way: the
 * application is submitted, carries no outcome and no response was ever
 * recorded. Rejected, withdrawn, no-response and offer applications are
 * never awaiting a response.
 */
export function isAwaitingResponse(app: Application): boolean {
  return app.status === "submitted" && app.outcome === null && !app.responseReceived;
}

/**
 * Calendar days since the recorded submission date, or null when the wait
 * cannot be known (not submitted, no date recorded, unparseable date).
 * Future dates are clamped to 0 — an application never waits negative days.
 */
export function waitingDays(app: Application, now: Date = new Date()): number | null {
  if (app.status !== "submitted" || !app.submittedAt) return null;
  const submitted = safeParse(app.submittedAt);
  if (!submitted) return null;
  const days = differenceInCalendarDays(now, submitted);
  return days < 0 ? 0 : days;
}

/** Maps a waiting-day count onto a health recommendation; null if unknown. */
export function classifyResponseHealth(days: number | null): ResponseHealth | null {
  if (days === null) return null;
  if (days >= RESPONSE_HEALTH_THRESHOLDS.longWaitMinDays) return "long_wait";
  if (days > RESPONSE_HEALTH_THRESHOLDS.normalMaxDays) return "follow_up_suggested";
  return "normal";
}

/** "Submitted today" · "Waiting 2 days" · "Waiting 15 days". */
export function formatWaitingLabel(days: number): string {
  if (days === 0) return "Submitted today";
  return `Waiting ${days} day${days === 1 ? "" : "s"}`;
}

/**
 * Days between the recorded submission and the recorded response (the
 * latest "response received" event). Null when either side is missing or
 * unparseable — a response date is never invented.
 */
export function timeToResponseDays(app: Application): number | null {
  const submitted = safeParse(app.submittedAt);
  if (!submitted) return null;
  const respondedAt = responseDate(app);
  if (!respondedAt) return null;
  const days = differenceInCalendarDays(respondedAt, submitted);
  return days < 0 ? 0 : days;
}

/**
 * When the employer first replied, as recorded. An explicit "response
 * received" event wins (the latest one, if it was toggled). Without one, the
 * earliest event that can only follow a reply counts: moving past "awaiting
 * response", an interview, a rejection or an offer — moving a card straight
 * to Screening never records a separate response event.
 */
export function responseDate(app: Application): Date | null {
  const explicit = [...app.events].reverse().find((e) => e.kind === "response" && e.detail === "yes");
  if (explicit) return safeParse(explicit.at);
  let earliest: Date | null = null;
  for (const e of app.events) {
    const implies =
      (e.kind === "stage" && e.detail !== undefined && e.detail !== "awaiting_response") ||
      e.kind === "interview" ||
      (e.kind === "outcome" && (e.detail === "rejected" || e.detail === "offer"));
    if (!implies) continue;
    const at = safeParse(e.at);
    if (at && (earliest === null || at < earliest)) earliest = at;
  }
  return earliest;
}

function safeParse(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  try {
    const parsed = parseISO(iso);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/* ── Per-application summary ─────────────────────────── */

export interface AwaitingResponseSummary {
  awaiting: boolean;
  days: number | null;
  health: ResponseHealth | null;
  label: string | null;
}

const NOT_AWAITING: AwaitingResponseSummary = { awaiting: false, days: null, health: null, label: null };

/** One-call summary for tables and detail pages. */
export function awaitingResponseSummary(app: Application, now: Date = new Date()): AwaitingResponseSummary {
  if (!isAwaitingResponse(app)) return NOT_AWAITING;
  const days = waitingDays(app, now);
  return {
    awaiting: true,
    days,
    health: classifyResponseHealth(days),
    label: days === null ? null : formatWaitingLabel(days),
  };
}

/* ── Dashboard aggregate ─────────────────────────────── */

export interface LongestWait {
  app: Application;
  days: number;
  health: ResponseHealth;
}

export interface ResponseTrackingSummary {
  awaitingCount: number;
  /** Awaiting applications with no recorded submission date. */
  withoutDate: number;
  /** Mean wait across awaiting applications with a known date; null if none. */
  averageDays: number | null;
  /** Awaiting applications at or beyond the follow-up threshold. */
  needsAttention: number;
  counts: Record<ResponseHealth, number>;
  /** The longest known waits, longest first. */
  longestWaits: LongestWait[];
}

/**
 * Aggregates response-tracking numbers for the dashboard. Applications
 * without a usable submission date are counted as awaiting but excluded
 * from the average and the longest-wait list, since their wait is unknown.
 */
export function summarizeResponseTracking(
  apps: Application[],
  now: Date = new Date(),
  limit = 5,
): ResponseTrackingSummary {
  const counts: Record<ResponseHealth, number> = { normal: 0, follow_up_suggested: 0, long_wait: 0 };
  let awaitingCount = 0;
  let withoutDate = 0;
  let totalDays = 0;
  let dated = 0;
  const waits: LongestWait[] = [];

  for (const app of apps) {
    if (!isAwaitingResponse(app)) continue;
    awaitingCount += 1;
    const days = waitingDays(app, now);
    if (days === null) {
      withoutDate += 1;
      continue;
    }
    const health = classifyResponseHealth(days)!;
    counts[health] += 1;
    totalDays += days;
    dated += 1;
    waits.push({ app, days, health });
  }

  waits.sort((a, b) => b.days - a.days);

  return {
    awaitingCount,
    withoutDate,
    averageDays: dated > 0 ? Math.round(totalDays / dated) : null,
    needsAttention: counts.follow_up_suggested + counts.long_wait,
    counts,
    longestWaits: waits.slice(0, limit),
  };
}

/**
 * Awaiting applications whose recorded wait has reached the stale threshold,
 * longest first. Only a suggestion: closing them is always the user's call.
 */
export function staleApplications(apps: Application[], now: Date = new Date()): Application[] {
  return apps
    .map((app) => ({ app, days: isAwaitingResponse(app) ? waitingDays(app, now) : null }))
    .filter((x): x is { app: Application; days: number } => x.days !== null && x.days >= RESPONSE_HEALTH_THRESHOLDS.staleMinDays)
    .sort((a, b) => b.days - a.days)
    .map((x) => x.app);
}
