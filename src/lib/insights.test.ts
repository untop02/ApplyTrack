import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { funnelStages, searchInsights, timelineSeries, weeksSinceFirstSubmission } from "@/lib/analytics";
import { kanbanColumn } from "@/lib/constants";
import { responseDate, timeToResponseDays } from "@/lib/responseTracking";
import type { Application } from "@/types";

const base = () => createInitialData().applications[0]!;
const app = (patch: Partial<Application>): Application => ({ ...base(), ...patch });

describe("funnel keeps progress after an application is concluded", () => {
  it("counts a rejection after an interview as having reached interview", () => {
    const apps = [
      app({ id: "a", stage: "interview", outcome: "rejected", responseReceived: true }),
      app({ id: "b", stage: "screening", outcome: null }),
      app({ id: "c", stage: "awaiting_response", outcome: "no_response" }),
      app({ id: "d", stage: "offer", outcome: "offer" }),
    ];
    expect(funnelStages(apps).map((s) => s.count)).toEqual([4, 3, 2, 1]);
  });
});

describe("timelineSeries", () => {
  // Thursday 4.12.2026; the current week is Mon 30.11 – Sun 6.12.
  const now = new Date("2026-12-04T12:00:00");

  it("includes submissions made on a Sunday afternoon", () => {
    const apps = [app({ submittedAt: new Date("2026-11-29T15:00:00").toISOString() })]; // Sunday of the previous week
    const series = timelineSeries(apps, 2, now);
    expect(series.map((p) => p.applications)).toEqual([1, 0]);
    expect(series[0]!.label).toBe("23.11");
  });

  it("counts one response per application, even when toggled", () => {
    const apps = [
      app({
        submittedAt: new Date("2026-11-24T12:00:00").toISOString(),
        responseReceived: true,
        events: [
          { id: "1", kind: "response", at: new Date("2026-12-01T09:00:00").toISOString(), detail: "yes" },
          { id: "2", kind: "response", at: new Date("2026-12-01T10:00:00").toISOString(), detail: "no" },
          { id: "3", kind: "response", at: new Date("2026-12-02T10:00:00").toISOString(), detail: "yes" },
        ],
      }),
    ];
    expect(timelineSeries(apps, 2, now).map((p) => p.responses)).toEqual([0, 1]);
  });
});

describe("weeksSinceFirstSubmission", () => {
  const now = new Date("2026-12-04T12:00:00");
  it("spans back to the first submission, clamped to 4–104 weeks", () => {
    expect(weeksSinceFirstSubmission([], now)).toBe(12);
    expect(weeksSinceFirstSubmission([app({ submittedAt: "2026-11-30T12:00:00.000Z" })], now)).toBe(4);
    expect(weeksSinceFirstSubmission([app({ submittedAt: "2026-09-01T12:00:00.000Z" })], now)).toBe(14);
    expect(weeksSinceFirstSubmission([app({ submittedAt: "2020-01-01T12:00:00.000Z" })], now)).toBe(104);
  });
});

describe("responseDate", () => {
  it("falls back to the first stage move when no response event was recorded", () => {
    const a = app({
      submittedAt: "2026-11-01T12:00:00.000Z",
      stage: "interview",
      events: [
        { id: "1", kind: "stage", at: "2026-11-08T12:00:00.000Z", detail: "screening" },
        { id: "2", kind: "stage", at: "2026-11-12T12:00:00.000Z", detail: "interview" },
      ],
    });
    expect(responseDate(a)?.toISOString()).toBe("2026-11-08T12:00:00.000Z");
    expect(timeToResponseDays(a)).toBe(7);
  });

  it("ignores moves back to awaiting response and non-reply outcomes", () => {
    const a = app({
      events: [
        { id: "1", kind: "stage", at: "2026-11-08T12:00:00.000Z", detail: "awaiting_response" },
        { id: "2", kind: "outcome", at: "2026-11-09T12:00:00.000Z", detail: "withdrawn" },
      ],
    });
    expect(responseDate(a)).toBeNull();
  });
});

describe("searchInsights", () => {
  it("computes rates, median reply time and a per-source breakdown", () => {
    const apps = [
      app({ id: "a", source: "LinkedIn", stage: "interview", outcome: "rejected", submittedAt: "2026-11-01T12:00:00.000Z",
        events: [{ id: "e", kind: "stage", at: "2026-11-05T12:00:00.000Z", detail: "interview" }] }),
      app({ id: "b", source: "LinkedIn", submittedAt: "2026-11-01T12:00:00.000Z", responseReceived: true,
        events: [{ id: "e", kind: "response", at: "2026-11-11T12:00:00.000Z", detail: "yes" }] }),
      app({ id: "c", source: "Company site" }),
      app({ id: "d" }),
      app({ id: "t", status: "tracked", submissionConfirmed: false }),
    ];
    const s = searchInsights(apps);
    expect(s.submitted).toBe(4);
    expect(s.responded).toBe(2);
    expect(s.responseRate).toBe(0.5);
    expect(s.reachedInterview).toBe(1);
    expect(s.medianDaysToResponse).toBe(7); // median of 4 and 10
    expect(s.timedResponses).toBe(2);
    expect(s.bySource).toEqual([
      { source: "LinkedIn", submitted: 2, responses: 2, interviews: 1 },
      { source: "Company site", submitted: 1, responses: 0, interviews: 0 },
      { source: "Not recorded", submitted: 1, responses: 0, interviews: 0 },
    ]);
  });

  it("breaks results down by CV version only once versions are recorded", () => {
    expect(searchInsights([app({ id: "x" })]).byResume).toEqual([]);
    const apps = [
      app({ id: "a", documents: { resume: "CV A" }, responseReceived: true }),
      app({ id: "b", documents: { resume: "CV A" } }),
      app({ id: "c", documents: { resume: " CV B " }, stage: "interview" }),
      app({ id: "d" }),
    ];
    expect(searchInsights(apps).byResume).toEqual([
      { source: "CV A", submitted: 2, responses: 1, interviews: 0 },
      { source: "CV B", submitted: 1, responses: 1, interviews: 1 },
      { source: "Not recorded", submitted: 1, responses: 0, interviews: 0 },
    ]);
  });

  it("returns null rates when nothing is submitted", () => {
    const s = searchInsights([]);
    expect(s.responseRate).toBeNull();
    expect(s.medianDaysToResponse).toBeNull();
  });
});

describe("kanbanColumn", () => {
  it("places every application in exactly one sensible column", () => {
    expect(kanbanColumn(app({ stage: "offer", outcome: "offer" }))).toBe("offer");
    expect(kanbanColumn(app({ stage: "interview", outcome: "rejected" }))).toBe("concluded");
    expect(kanbanColumn(app({ status: "tracked", outcome: null }))).toBe("tracked");
    expect(kanbanColumn(app({ status: "tracked", outcome: "withdrawn" }))).toBe("concluded");
    expect(kanbanColumn(app({ stage: "screening" }))).toBe("screening");
  });
});
