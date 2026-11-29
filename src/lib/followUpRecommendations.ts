import { addBusinessDays, addDays, format, isValid, parseISO } from "date-fns";
import { isAwaitingResponse, waitingDays } from "@/lib/responseTracking";
import type { Application, FollowUp, FollowUpType, Interview, StoreData } from "@/types";

/* ── Baseline rules (centrally configurable) ─────────── */

export const FOLLOW_UP_RULES = {
  /** First follow-up: calendar days after submission. */
  firstFollowUpDays: 7,
  /** After the last recorded communication: business days of breathing room. */
  businessDaysAfterCommunication: 5,
  /** After a past interview with no known next step: business days. */
  businessDaysAfterInterview: 3,
} as const;

/** Follow-up types that represent an actual outreach to the employer. */
const OUTREACH_TYPES: FollowUpType[] = ["email", "call", "message"];

export type RecommendationOrigin = "first_followup" | "after_communication" | "after_interview";
export type RecommendationTiming = "overdue" | "today" | "upcoming";
export type RecommendationPriority = "high" | "medium" | "low";

export interface FollowUpRecommendation {
  applicationId: string;
  company: string;
  position: string;
  /** Recommended contact date, yyyy-MM-dd (local). */
  date: string;
  priority: RecommendationPriority;
  timing: RecommendationTiming;
  /** Human-readable explanation naming the actual rule that produced it. */
  reason: string;
  origin: RecommendationOrigin;
  /** The anchor date the rule was applied to, yyyy-MM-dd. */
  basisDate: string;
  /** Calendar days since submission (Phase 1 logic); null when unknown. */
  waitingDays: number | null;
}

export type NoActionKind = "interview_scheduled" | "missing_submission_date";

export interface NoActionItem {
  applicationId: string;
  company: string;
  position: string;
  kind: NoActionKind;
  reason: string;
}

export interface FollowUpPlan {
  /** At most one generated recommendation per awaiting application. */
  recommendations: FollowUpRecommendation[];
  /** Awaiting applications that currently need no follow-up, with the reason. */
  noAction: NoActionItem[];
  /**
   * Open work per date bucket: every not-done follow-up record plus every
   * generated recommendation — exactly what the Follow-ups page shows.
   */
  counts: { overdue: number; today: number; upcoming: number };
}

/* ── Engine (pure — everything derives from `now`) ───── */

/**
 * Builds the follow-up plan from real records only:
 *
 *  - Eligibility and waiting-time data come from the Phase 1 response
 *    tracking logic (isAwaitingResponse / waitingDays).
 *  - First follow-up: FOLLOW_UP_RULES.firstFollowUpDays calendar days after
 *    submission.
 *  - After the last recorded communication (an employer response event or a
 *    completed outreach follow-up): at least
 *    FOLLOW_UP_RULES.businessDaysAfterCommunication business days.
 *  - After a past interview with no known next step:
 *    FOLLOW_UP_RULES.businessDaysAfterInterview business days.
 *  - Open follow-up records are surfaced as-is (never duplicated), and
 *    future ones suppress any generated recommendation.
 *  - An upcoming interview suppresses recommendations entirely.
 *
 * Rejected, withdrawn, concluded, responded and unsubmitted applications are
 * never recommended. Nothing here changes application state.
 *
 * The application-deadline rule and the promised-response-date rule are not
 * implemented: the data model has no structured field for either, and
 * free-text notes must not be parsed.
 */
export function buildFollowUpPlan(
  data: Pick<StoreData, "applications" | "followUps" | "interviews">,
  now: Date = new Date(),
): FollowUpPlan {
  const today = format(now, "yyyy-MM-dd");
  const recommendations: FollowUpRecommendation[] = [];
  const noAction: NoActionItem[] = [];
  const counts = { overdue: 0, today: 0, upcoming: 0 };

  // Open follow-up records are real scheduled work for every application —
  // they show up in the date buckets regardless of application state.
  for (const record of data.followUps) {
    if (record.done) continue;
    const bucket = bucketOf(record.dueAt, now);
    if (bucket) counts[bucket] += 1;
  }

  for (const app of data.applications) {
    // Eligibility: reuse Phase 1 exactly — submitted, no outcome, no
    // recorded response.
    if (!isAwaitingResponse(app)) continue;

    // A scheduled follow-up already exists: surfacing the record itself
    // (counted above and shown by the page) replaces any new recommendation.
    // Records with unusable dates can neither be surfaced nor suppress.
    const hasOpenRecord = data.followUps.some(
      (f) => f.applicationId === app.id && !f.done && safeParse(f.dueAt) !== null,
    );
    if (hasOpenRecord) continue;

    // An upcoming interview makes any contact recommendation inappropriate.
    const nextInterview = nextUpcomingInterview(data.interviews, app.id, now);
    if (nextInterview) {
      noAction.push({
        applicationId: app.id,
        company: app.company,
        position: app.position,
        kind: "interview_scheduled",
        reason: nextInterview.date
          ? `Interview scheduled for ${nextInterview.date} — no follow-up recommended while a recruitment step is pending.`
          : "An interview is scheduled — no follow-up recommended while a recruitment step is pending.",
      });
      continue;
    }

    // The latest recorded communication wins: an employer response event or
    // the user's own completed outreach, whichever happened last.
    const lastResponse = latestResponseEvent(app);
    const lastOutreach = latestOutreach(data.followUps, app.id);
    const communication =
      lastResponse && lastOutreach
        ? lastResponse.at >= lastOutreach.at
          ? lastResponse
          : lastOutreach
        : (lastResponse ?? lastOutreach);
    if (communication) {
      recommendations.push(
        makeRecommendation(app, {
          origin: "after_communication",
          basis: communication.at,
          basisLabel: communication.kind === "employer_response" ? "Employer response recorded on" : "You last contacted them on",
          businessDays: true,
          businessDayCount: FOLLOW_UP_RULES.businessDaysAfterCommunication,
          waitingDays: waitingDays(app, now),
          today,
        }),
      );
      continue;
    }

    // After a past interview with no known next step or response.
    const lastInterview = latestPastInterview(data.interviews, app.id, now);
    if (lastInterview) {
      recommendations.push(
        makeRecommendation(app, {
          origin: "after_interview",
          basis: lastInterview.at,
          basisLabel: "Interview on",
          businessDays: true,
          businessDayCount: FOLLOW_UP_RULES.businessDaysAfterInterview,
          waitingDays: waitingDays(app, now),
          today,
        }),
      );
      continue;
    }

    // Baseline: the submission-date rule.
    const submitted = safeParse(app.submittedAt);
    if (submitted) {
      recommendations.push(
        makeRecommendation(app, {
          origin: "first_followup",
          basis: submitted,
          basisLabel: "Submitted on",
          businessDays: false,
          businessDayCount: FOLLOW_UP_RULES.firstFollowUpDays,
          waitingDays: waitingDays(app, now),
          today,
        }),
      );
      continue;
    }

    // Nothing to base a recommendation on — do not invent a date.
    noAction.push({
      applicationId: app.id,
      company: app.company,
      position: app.position,
      kind: "missing_submission_date",
      reason: "No submission date recorded — add the real date to enable follow-up scheduling.",
    });
  }

  const timingOrder: Record<RecommendationTiming, number> = { overdue: 0, today: 1, upcoming: 2 };
  recommendations.sort(
    (a, b) =>
      timingOrder[a.timing] - timingOrder[b.timing] ||
      a.date.localeCompare(b.date) ||
      a.company.localeCompare(b.company),
  );

  return { recommendations, noAction, counts };
}

/* ── Helpers ─────────────────────────────────────────── */

interface BasisOptions {
  origin: RecommendationOrigin;
  /** Anchor date the rule is applied to. */
  basis: Date;
  basisLabel: string;
  /** Use business-day arithmetic instead of calendar days. */
  businessDays: boolean;
  businessDayCount: number;
  waitingDays: number | null;
  today: string;
}

const PRIORITY_BY_TIMING: Record<RecommendationTiming, RecommendationPriority> = {
  overdue: "high",
  today: "medium",
  upcoming: "low",
};

function makeRecommendation(
  app: Application,
  { origin, basis, basisLabel, businessDays, businessDayCount, waitingDays: waited, today }: BasisOptions,
): FollowUpRecommendation {
  const target = businessDays ? addBusinessDays(basis, businessDayCount) : addDays(basis, businessDayCount);
  const date = format(target, "yyyy-MM-dd");
  const timing = timingOf(date, today);
  const tail =
    origin === "first_followup"
      ? `first follow-up recommended ${businessDayCount} days after submission.`
      : origin === "after_interview"
        ? `check in ${businessDayCount} business days later if no next step follows.`
        : `allow at least ${businessDayCount} business days before the next follow-up.`;

  return {
    applicationId: app.id,
    company: app.company,
    position: app.position,
    date,
    priority: PRIORITY_BY_TIMING[timing],
    timing,
    reason: `${basisLabel} ${format(basis, "d.M.yyyy")} — ${tail}`,
    origin,
    basisDate: format(basis, "yyyy-MM-dd"),
    waitingDays: waited,
  };
}

function timingOf(date: string, today: string): RecommendationTiming {
  if (date < today) return "overdue";
  if (date === today) return "today";
  return "upcoming";
}

function bucketOf(iso: string, now: Date): RecommendationTiming | null {
  const parsed = safeParse(iso);
  if (!parsed) return null;
  return timingOf(format(parsed, "yyyy-MM-dd"), format(now, "yyyy-MM-dd"));
}

function nextUpcomingInterview(
  interviews: Interview[],
  applicationId: string,
  now: Date,
): { at: Date; date: string | null } | null {
  const upcoming = interviews
    .filter((i) => i.applicationId === applicationId && i.outcome === "pending")
    .map((i) => ({ interview: i, at: safeParse(i.at) }))
    .filter((entry): entry is { interview: Interview; at: Date } => entry.at !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const first = upcoming[0];
  if (!first) return null;
  if (first.at <= now) return null;
  return { at: first.at, date: format(first.at, "d.M.yyyy") };
}

function latestPastInterview(
  interviews: Interview[],
  applicationId: string,
  now: Date,
): { interview: Interview; at: Date } | null {
  const past = interviews
    .filter((i) => i.applicationId === applicationId)
    .map((i) => ({ interview: i, at: safeParse(i.at) }))
    .filter((entry): entry is { interview: Interview; at: Date } => entry.at !== null && entry.at <= now)
    .sort((a, b) => b.at.getTime() - a.at.getTime());
  const first = past[0];
  if (!first) return null;
  // A failed round means the process is waiting on a decision, not on
  // another nudge from the candidate.
  if (first.interview.outcome === "failed") return null;
  return { interview: first.interview, at: first.at };
}

interface Communication {
  at: Date;
  kind: "employer_response" | "own_outreach";
}

function latestResponseEvent(app: Application): Communication | null {
  const dates = app.events
    .filter((e) => e.kind === "response" && e.detail === "yes")
    .map((e) => safeParse(e.at))
    .filter((at): at is Date => at !== null)
    .sort((a, b) => b.getTime() - a.getTime());
  return dates[0] ? { at: dates[0], kind: "employer_response" } : null;
}

function latestOutreach(followUps: FollowUp[], applicationId: string): Communication | null {
  const dates = followUps
    .filter((f) => f.applicationId === applicationId && f.done && OUTREACH_TYPES.includes(f.type))
    .map((f) => safeParse(f.dueAt))
    .filter((at): at is Date => at !== null)
    .sort((a, b) => b.getTime() - a.getTime());
  return dates[0] ? { at: dates[0], kind: "own_outreach" } : null;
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
