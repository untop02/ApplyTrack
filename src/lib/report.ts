import { addDays, differenceInCalendarWeeks, endOfMonth, format, isValid, parseISO, startOfMonth, startOfWeek, subWeeks } from "date-fns";
import { currentState, STATE_META } from "@/lib/constants";
import type { Application } from "@/types";

/* ── Weekly goal ─────────────────────────────────────── */

export interface WeeklyProgress {
  /** Applications with a submission date in the current Monday–Sunday week. */
  thisWeek: number;
  goal: number | null;
  /** Consecutive completed weeks (before this one) that met the goal. */
  streak: number;
  /** The last `weeks` weeks, oldest first, for a small bar chart. */
  history: Array<{ weekStart: string; count: number }>;
}

const submittedOn = (a: Application): Date | null => {
  if (a.status !== "submitted" || !a.submittedAt) return null;
  const d = parseISO(a.submittedAt);
  return isValid(d) ? d : null;
};

export function weeklyProgress(apps: Application[], goal: number | undefined, now = new Date(), weeks = 8): WeeklyProgress {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const counts = new Map<number, number>();
  for (const a of apps) {
    const d = submittedOn(a);
    if (!d) continue;
    const ago = differenceInCalendarWeeks(now, d, { weekStartsOn: 1 });
    if (ago < 0) continue;
    counts.set(ago, (counts.get(ago) ?? 0) + 1);
  }
  const target = goal && goal > 0 ? Math.round(goal) : null;
  let streak = 0;
  if (target) {
    for (let ago = 1; ago < 520 && (counts.get(ago) ?? 0) >= target; ago++) streak++;
  }
  const history = Array.from({ length: weeks }, (_, i) => {
    const ago = weeks - 1 - i;
    return { weekStart: format(subWeeks(monday, ago), "yyyy-MM-dd"), count: counts.get(ago) ?? 0 };
  });
  return { thisWeek: counts.get(0) ?? 0, goal: target, streak, history };
}

/* ── Job-search report ───────────────────────────────── */

export interface ReportRow {
  id: string;
  /** Submission date, YYYY-MM-DD. */
  date: string;
  company: string;
  position: string;
  location?: string;
  source?: string;
  jobUrl?: string;
  state: string;
}

export interface JobSearchReport {
  from: string;
  to: string;
  rows: ReportRow[];
  /** Submitted applications with no recorded date — cannot be placed in any period. */
  undated: number;
}

/** Calendar month containing `month` (any date in it). */
export function monthRange(month: Date): { from: string; to: string } {
  return { from: format(startOfMonth(month), "yyyy-MM-dd"), to: format(endOfMonth(month), "yyyy-MM-dd") };
}

/** Every application submitted between `from` and `to` (inclusive, YYYY-MM-DD), oldest first. */
export function jobSearchReport(apps: Application[], from: string, to: string): JobSearchReport {
  const rows: ReportRow[] = [];
  let undated = 0;
  for (const a of apps) {
    if (a.status !== "submitted") continue;
    const d = submittedOn(a);
    if (!d) {
      undated++;
      continue;
    }
    const date = format(d, "yyyy-MM-dd");
    if (date < from || date > to) continue;
    rows.push({
      id: a.id,
      date,
      company: a.company,
      position: a.position,
      location: a.location,
      source: a.source,
      jobUrl: a.jobUrl,
      state: STATE_META[currentState(a)].label,
    });
  }
  rows.sort((x, y) => x.date.localeCompare(y.date) || x.company.localeCompare(y.company, "fi"));
  return { from, to, rows, undated };
}

const fiDate = (ymd: string) => format(parseISO(ymd), "d.M.yyyy");

/** Plain text for pasting into an employment-office form or an e-mail. */
export function reportText(report: JobSearchReport, name: string): string {
  const lines = [
    `Job applications ${fiDate(report.from)}–${fiDate(report.to)}${name ? ` — ${name}` : ""}`,
    `${report.rows.length} application${report.rows.length === 1 ? "" : "s"}`,
    "",
  ];
  report.rows.forEach((r, i) => {
    const where = [r.location, r.source].filter(Boolean).join(", ");
    lines.push(`${i + 1}. ${fiDate(r.date)} — ${r.company}: ${r.position}${where ? ` (${where})` : ""}`);
    if (r.jobUrl) lines.push(`   ${r.jobUrl}`);
  });
  return lines.join("\n");
}

/** Monday of the week `date` falls in, then the following Sunday — for week pickers. */
export function weekRange(date: Date): { from: string; to: string } {
  const start = startOfWeek(date, { weekStartsOn: 1 });
  return { from: format(start, "yyyy-MM-dd"), to: format(addDays(start, 6), "yyyy-MM-dd") };
}
