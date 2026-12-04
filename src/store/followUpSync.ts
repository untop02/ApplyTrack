import { addDays, parseISO, set, startOfDay } from "date-fns";
import type { StoreData } from "@/types";

/**
 * `Application.nextFollowUp` is a denormalised copy of the earliest open
 * follow-up reminder, shown in the table and Kanban. These helpers keep it
 * consistent whenever follow-up records change — previously deleting or
 * rescheduling a reminder left a stale (often "overdue") date behind.
 */

/** Earliest open follow-up due date for an application, if any. */
export function earliestOpenFollowUp(data: StoreData, applicationId: string): string | undefined {
  let earliest: string | undefined;
  for (const f of data.followUps) {
    if (f.applicationId !== applicationId || f.done) continue;
    if (earliest === undefined || f.dueAt < earliest) earliest = f.dueAt;
  }
  return earliest;
}

/** Recomputes nextFollowUp for the given applications only; others are untouched. */
export function syncNextFollowUp(
  data: StoreData,
  applicationIds: Iterable<string>,
  nowIso = new Date().toISOString(),
): StoreData {
  const ids = new Set(applicationIds);
  if (ids.size === 0) return data;
  let changed = false;
  const applications = data.applications.map((a) => {
    if (!ids.has(a.id)) return a;
    const next = earliestOpenFollowUp(data, a.id);
    if (next === a.nextFollowUp) return a;
    changed = true;
    return { ...a, nextFollowUp: next, updatedAt: nowIso };
  });
  return changed ? { ...data, applications } : data;
}

/**
 * New due date when snoozing a reminder by `days`. An overdue reminder is
 * snoozed from today, so "snooze 1 day" always means tomorrow at the latest.
 * The time of day is normalised to noon, matching how due dates are stored.
 */
export function snoozedDueAt(dueAt: string, days: number, now = new Date()): string {
  const due = startOfDay(parseISO(dueAt));
  const base = due < startOfDay(now) ? startOfDay(now) : due;
  return set(addDays(base, days), { hours: 12, minutes: 0, seconds: 0, milliseconds: 0 }).toISOString();
}

/**
 * Brings stored data in line with the rule above, for workspaces saved
 * before follow-ups were kept in sync:
 *  - an app with open reminders shows the earliest of them;
 *  - a date whose reminders were all completed or removed is cleared;
 *  - a date with no reminder record at all (very old data, where the date
 *    was the only place it lived) becomes a real reminder, so it shows on
 *    the Follow-ups page instead of only as a stray badge.
 * Idempotent: data that is already consistent is returned as-is.
 */
export function reconcileFollowUps(data: StoreData, makeId: () => string): StoreData {
  const byApp = new Map<string, { open: string | undefined; any: boolean }>();
  for (const f of data.followUps) {
    const entry = byApp.get(f.applicationId) ?? { open: undefined, any: false };
    entry.any = true;
    if (!f.done && (entry.open === undefined || f.dueAt < entry.open)) entry.open = f.dueAt;
    byApp.set(f.applicationId, entry);
  }
  const created: StoreData["followUps"] = [];
  let changed = false;
  const applications = data.applications.map((a) => {
    const entry = byApp.get(a.id);
    let next = entry?.open;
    if (!entry?.any && a.nextFollowUp) {
      created.push({ id: makeId(), applicationId: a.id, type: "email", dueAt: a.nextFollowUp, note: "Follow up on application", done: false });
      next = a.nextFollowUp;
    }
    if (next === a.nextFollowUp) return a;
    changed = true;
    return { ...a, nextFollowUp: next };
  });
  if (!changed && created.length === 0) return data;
  return { ...data, applications, followUps: [...data.followUps, ...created] };
}
