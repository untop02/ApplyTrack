import { differenceInCalendarDays, isValid, parseISO } from "date-fns";
import type { Application, Priority } from "@/types";

/**
 * Application deadlines ("apply by"). They only matter while an application
 * is still being prepared — tracked, not sent, not concluded. Once it is
 * submitted the deadline is history and is no longer flagged.
 */

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/** Days before the deadline when it starts being flagged as "soon". */
export const DEADLINE_SOON_DAYS = 3;

/** The deadline the user set, or the imported advert's one; YYYY-MM-DD. */
export function deadlineOf(app: Application): string | null {
  const raw: unknown = app.deadline !== undefined ? app.deadline : app.imported?.applicationDeadline;
  if (typeof raw !== "string" || !raw) return null;
  const day = raw.slice(0, 10);
  return isValid(parseISO(day)) ? day : null;
}

/** Still being prepared: not sent and not concluded. */
export function isToApply(app: Application): boolean {
  return app.status !== "submitted" && app.outcome === null;
}

export type DeadlineTone = "passed" | "today" | "soon" | "later";

export interface DeadlineInfo {
  date: string;
  /** Calendar days until the deadline; negative once it has passed. */
  days: number;
  tone: DeadlineTone;
  label: string;
}

export function deadlineLabel(days: number): string {
  if (days < -1) return `Closed ${-days} days ago`;
  if (days === -1) return "Closed yesterday";
  if (days === 0) return "Closes today";
  if (days === 1) return "Closes tomorrow";
  return `Closes in ${days} days`;
}

/** Deadline status for an application still to be sent; null otherwise. */
export function deadlineInfo(app: Application, now = new Date()): DeadlineInfo | null {
  if (!isToApply(app)) return null;
  const date = deadlineOf(app);
  if (!date) return null;
  const days = differenceInCalendarDays(parseISO(date), now);
  const tone: DeadlineTone = days < 0 ? "passed" : days === 0 ? "today" : days <= DEADLINE_SOON_DAYS ? "soon" : "later";
  return { date, days, tone, label: deadlineLabel(days) };
}

export const DEADLINE_BADGE: Record<DeadlineTone, string> = {
  passed: "bg-gray-100 text-gray-500",
  today: "bg-red-50 text-red-600",
  soon: "bg-amber-50 text-amber-700",
  later: "bg-gray-100 text-gray-600",
};

/**
 * Applications still to send, most urgent first: open deadlines soonest
 * first, then those without a deadline (high priority first, newest first),
 * and passed deadlines last — they can still be sent, but rarely are.
 */
export function applyQueue(apps: Application[], now = new Date()): Array<{ app: Application; deadline: DeadlineInfo | null }> {
  const group = (d: DeadlineInfo | null) => (d === null ? 1 : d.days < 0 ? 2 : 0);
  return apps
    .filter(isToApply)
    .map((app) => ({ app, deadline: deadlineInfo(app, now) }))
    .sort(
      (a, b) =>
        group(a.deadline) - group(b.deadline) ||
        (a.deadline && b.deadline ? a.deadline.days - b.deadline.days : 0) ||
        PRIORITY_RANK[a.app.priority] - PRIORITY_RANK[b.app.priority] ||
        b.app.createdAt.localeCompare(a.app.createdAt),
    );
}
