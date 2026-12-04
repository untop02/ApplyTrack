import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { jobSearchReport, monthRange, reportText, weeklyProgress } from "@/lib/report";
import type { Application } from "@/types";

const base = createInitialData().applications[0]!;
const sent = (id: string, day: string | null, over: Partial<Application> = {}): Application => ({
  ...base,
  id,
  company: `Co ${id}`,
  submittedAt: day ? `${day}T12:00:00.000Z` : null,
  ...over,
});

// Friday 4.12.2026 — the week runs Mon 30.11 … Sun 6.12.
const NOW = new Date("2026-12-04T10:00:00");

describe("weeklyProgress", () => {
  const apps = [
    sent("a", "2026-11-30"),
    sent("b", "2026-12-03"),
    sent("c", "2026-11-25"),
    sent("d", "2026-11-23"),
    sent("e", "2026-11-17"),
    sent("f", "2026-11-18"),
    sent("g", "2026-11-12"), // week of 9.11 — only one that week
    sent("h", null),
    sent("i", "2026-12-02", { status: "tracked" }),
  ];

  it("counts this week's dated submissions only", () => {
    expect(weeklyProgress(apps, 2, NOW).thisWeek).toBe(2);
  });

  it("counts the streak of past weeks meeting the goal", () => {
    expect(weeklyProgress(apps, 2, NOW).streak).toBe(2); // weeks of 23.11 and 16.11
    expect(weeklyProgress(apps, 3, NOW).streak).toBe(0);
    expect(weeklyProgress(apps, undefined, NOW)).toMatchObject({ goal: null, streak: 0 });
  });

  it("returns a history oldest first ending with this week", () => {
    const { history } = weeklyProgress(apps, 2, NOW, 4);
    expect(history).toEqual([
      { weekStart: "2026-11-09", count: 1 },
      { weekStart: "2026-11-16", count: 2 },
      { weekStart: "2026-11-23", count: 2 },
      { weekStart: "2026-11-30", count: 2 },
    ]);
  });
});

describe("jobSearchReport", () => {
  const apps = [
    sent("late", "2026-11-30", { company: "Zeta", location: "Espoo", source: "LinkedIn", jobUrl: "https://z.fi/1" }),
    sent("early", "2026-11-02", { company: "Alfa" }),
    sent("out", "2026-12-01"),
    sent("undated", null),
    sent("tracked", "2026-11-10", { status: "tracked" }),
  ];

  it("lists the month's submissions oldest first and counts undated ones", () => {
    const { from, to } = monthRange(new Date("2026-11-15"));
    expect([from, to]).toEqual(["2026-11-01", "2026-11-30"]);
    const report = jobSearchReport(apps, from, to);
    expect(report.rows.map((r) => r.id)).toEqual(["early", "late"]);
    expect(report.undated).toBe(1);
    expect(report.rows[1]!.state).toBe("Awaiting response");
  });

  it("formats a pasteable text summary", () => {
    const text = reportText(jobSearchReport(apps, "2026-11-01", "2026-11-30"), "Test User");
    expect(text).toContain("Job applications 1.11.2026–30.11.2026 — Test User");
    expect(text).toContain("2 applications");
    expect(text).toContain("2. 30.11.2026 — Zeta: Digital Growth Developer (Espoo, LinkedIn)");
    expect(text).toContain("   https://z.fi/1");
  });
});
