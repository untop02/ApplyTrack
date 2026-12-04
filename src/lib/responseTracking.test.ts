import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import {
  awaitingResponseSummary,
  classifyResponseHealth,
  formatWaitingLabel,
  isAwaitingResponse,
  RESPONSE_HEALTH,
  RESPONSE_HEALTH_THRESHOLDS,
  staleApplications,
  summarizeResponseTracking,
  timeToResponseDays,
  waitingDays,
} from "@/lib/responseTracking";
import type { Application } from "@/types";

/** Fixed reference clock: 20.11.2026 at 09:00 local time. */
const NOW = new Date(2026, 10, 20, 9, 0, 0);

/** ISO submission timestamp n calendar days before NOW, anchored at noon exactly like the store does. */
function submittedDaysAgo(days: number): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() - days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return new Date(`${yyyy}-${mm}-${dd}T12:00:00`).toISOString();
}

let sequence = 0;

function makeApp(overrides: Partial<Application> = {}): Application {
  sequence += 1;
  return {
    id: `app_test${sequence}`,
    company: "Helsinki Works",
    position: "Developer",
    currency: "EUR",
    status: "submitted",
    submissionConfirmed: true,
    submittedAt: submittedDaysAgo(0),
    stage: "awaiting_response",
    responseReceived: false,
    outcome: null,
    priority: "medium",
    notes: [],
    contacts: [],
    events: [],
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides,
  };
}

describe("RESPONSE_HEALTH_THRESHOLDS", () => {
  it("keeps the centrally configured boundaries", () => {
    expect(RESPONSE_HEALTH_THRESHOLDS.normalMaxDays).toBe(6);
    expect(RESPONSE_HEALTH_THRESHOLDS.followUpMaxDays).toBe(13);
    expect(RESPONSE_HEALTH_THRESHOLDS.longWaitMinDays).toBe(14);
  });
});

describe("classifyResponseHealth", () => {
  it.each([
    [0, "normal"],
    [3, "normal"],
    [6, "normal"],
    [7, "follow_up_suggested"],
    [13, "follow_up_suggested"],
    [14, "long_wait"],
    [40, "long_wait"],
  ])("classifies %i days as %s", (days, expected) => {
    expect(classifyResponseHealth(days)).toBe(expected);
  });

  it("returns null when the waiting time is unknown", () => {
    expect(classifyResponseHealth(null)).toBeNull();
  });
});

describe("waitingDays", () => {
  it.each([
    [0, 0],
    [2, 2],
    [6, 6],
    [7, 7],
    [8, 8],
    [13, 13],
    [14, 14],
    [15, 15],
  ])("counts %i calendar days for a submission %i days ago", (ago, expected) => {
    expect(waitingDays(makeApp({ submittedAt: submittedDaysAgo(ago) }), NOW)).toBe(expected);
  });

  it("returns null when no submission date is recorded", () => {
    expect(waitingDays(makeApp({ submittedAt: null }), NOW)).toBeNull();
  });

  it("returns null for unparseable dates", () => {
    expect(waitingDays(makeApp({ submittedAt: "not-a-date" }), NOW)).toBeNull();
  });

  it("clamps future dates to 0 instead of counting negative days", () => {
    const future = new Date(NOW);
    future.setDate(future.getDate() + 3);
    const yyyy = future.getFullYear();
    const mm = String(future.getMonth() + 1).padStart(2, "0");
    const dd = String(future.getDate()).padStart(2, "0");
    const iso = new Date(`${yyyy}-${mm}-${dd}T12:00:00`).toISOString();
    expect(waitingDays(makeApp({ submittedAt: iso }), NOW)).toBe(0);
  });

  it("returns null for applications that were never submitted", () => {
    const app = makeApp({ status: "tracked", submissionConfirmed: false, submittedAt: null });
    expect(waitingDays(app, NOW)).toBeNull();
  });
});

describe("isAwaitingResponse", () => {
  it("is true for a submitted application with no recorded reaction", () => {
    expect(isAwaitingResponse(makeApp())).toBe(true);
  });

  it("stays true while awaiting even without a recorded date", () => {
    expect(isAwaitingResponse(makeApp({ submittedAt: null }))).toBe(true);
  });

  it.each([
    ["rejected"],
    ["withdrawn"],
    ["no_response"],
    ["offer"],
  ] as const)("is false once the process concluded with %s", (outcome) => {
    expect(isAwaitingResponse(makeApp({ outcome }))).toBe(false);
  });

  it("is false once a response has been recorded", () => {
    expect(isAwaitingResponse(makeApp({ responseReceived: true }))).toBe(false);
  });

  it("is false for applications that are only tracked", () => {
    const app = makeApp({ status: "tracked", submissionConfirmed: false, submittedAt: null });
    expect(isAwaitingResponse(app)).toBe(false);
  });
});

describe("awaitingResponseSummary", () => {
  it("describes a waiting application with label and health", () => {
    const summary = awaitingResponseSummary(makeApp({ submittedAt: submittedDaysAgo(8) }), NOW);
    expect(summary).toEqual({
      awaiting: true,
      days: 8,
      health: "follow_up_suggested",
      label: "Waiting 8 days",
    });
  });

  it("stays awaiting without a date but invents no waiting time", () => {
    const summary = awaitingResponseSummary(makeApp({ submittedAt: null }), NOW);
    expect(summary.awaiting).toBe(true);
    expect(summary.days).toBeNull();
    expect(summary.health).toBeNull();
    expect(summary.label).toBeNull();
  });

  it("returns nothing for closed applications", () => {
    const summary = awaitingResponseSummary(makeApp({ outcome: "rejected" }), NOW);
    expect(summary).toEqual({ awaiting: false, days: null, health: null, label: null });
  });
});

describe("formatWaitingLabel", () => {
  it("labels singular, plural and the submitted-today case", () => {
    expect(formatWaitingLabel(0)).toBe("Submitted today");
    expect(formatWaitingLabel(1)).toBe("Waiting 1 day");
    expect(formatWaitingLabel(2)).toBe("Waiting 2 days");
    expect(formatWaitingLabel(15)).toBe("Waiting 15 days");
  });
});

describe("timeToResponseDays", () => {
  it("measures submission to the recorded response event", () => {
    const app = makeApp({
      submittedAt: submittedDaysAgo(12),
      responseReceived: true,
      events: [{ id: "ev_1", kind: "response", at: submittedDaysAgo(3), detail: "yes" }],
    });
    expect(timeToResponseDays(app)).toBe(9);
  });

  it("uses the latest response-received event when toggled back and forth", () => {
    const app = makeApp({
      submittedAt: submittedDaysAgo(12),
      responseReceived: true,
      events: [
        { id: "ev_1", kind: "response", at: submittedDaysAgo(10), detail: "yes" },
        { id: "ev_2", kind: "response", at: submittedDaysAgo(5), detail: "no" },
        { id: "ev_3", kind: "response", at: submittedDaysAgo(2), detail: "yes" },
      ],
    });
    expect(timeToResponseDays(app)).toBe(10);
  });

  it("returns null when no response was recorded", () => {
    expect(timeToResponseDays(makeApp({ submittedAt: submittedDaysAgo(12) }))).toBeNull();
  });

  it("returns null without a submission date, even when a response exists", () => {
    const app = makeApp({
      submittedAt: null,
      responseReceived: true,
      events: [{ id: "ev_1", kind: "response", at: submittedDaysAgo(1), detail: "yes" }],
    });
    expect(timeToResponseDays(app)).toBeNull();
  });

  it("returns null for an unparseable response date", () => {
    const app = makeApp({
      submittedAt: submittedDaysAgo(12),
      responseReceived: true,
      events: [{ id: "ev_1", kind: "response", at: "not-a-date", detail: "yes" }],
    });
    expect(timeToResponseDays(app)).toBeNull();
  });
});

describe("summarizeResponseTracking", () => {
  it("aggregates counts, average, attention and the five longest waits", () => {
    const apps = [
      makeApp({ submittedAt: submittedDaysAgo(2) }),
      makeApp({ submittedAt: submittedDaysAgo(6) }),
      makeApp({ submittedAt: submittedDaysAgo(7) }),
      makeApp({ submittedAt: submittedDaysAgo(14) }),
      makeApp({ submittedAt: submittedDaysAgo(16) }),
      makeApp({ submittedAt: null }),
      makeApp({ outcome: "rejected" }),
      makeApp({ responseReceived: true, submittedAt: submittedDaysAgo(10) }),
    ];
    const summary = summarizeResponseTracking(apps, NOW);

    expect(summary.awaitingCount).toBe(6);
    expect(summary.withoutDate).toBe(1);
    expect(summary.averageDays).toBe(9);
    expect(summary.needsAttention).toBe(3);
    expect(summary.counts).toEqual({ normal: 2, follow_up_suggested: 1, long_wait: 2 });
    expect(summary.longestWaits.map((w) => w.days)).toEqual([16, 14, 7, 6, 2]);
    expect(summary.longestWaits.every((w) => w.app.status === "submitted")).toBe(true);
  });

  it("reports no average when no waiting time is meaningful", () => {
    const summary = summarizeResponseTracking([makeApp({ submittedAt: null })], NOW);
    expect(summary.awaitingCount).toBe(1);
    expect(summary.withoutDate).toBe(1);
    expect(summary.averageDays).toBeNull();
    expect(summary.needsAttention).toBe(0);
    expect(summary.longestWaits).toEqual([]);
  });

  it("excludes rejected, withdrawn, responded and unsubmitted applications", () => {
    const apps = [
      makeApp({ outcome: "rejected", submittedAt: submittedDaysAgo(40) }),
      makeApp({ outcome: "withdrawn", submittedAt: submittedDaysAgo(40) }),
      makeApp({ responseReceived: true, submittedAt: submittedDaysAgo(40) }),
      makeApp({ status: "tracked", submissionConfirmed: false, submittedAt: null }),
    ];
    const summary = summarizeResponseTracking(apps, NOW);
    expect(summary.awaitingCount).toBe(0);
    expect(summary.longestWaits).toEqual([]);
  });

  it("respects the longest-waits limit", () => {
    const apps = [20, 19, 18, 17, 16, 15, 14].map((days) => makeApp({ submittedAt: submittedDaysAgo(days) }));
    const summary = summarizeResponseTracking(apps, NOW, 3);
    expect(summary.longestWaits.map((w) => w.days)).toEqual([20, 19, 18]);
  });
});

describe("honesty guards", () => {
  it("never presents a long wait as a rejection", () => {
    expect(RESPONSE_HEALTH.long_wait.description.toLowerCase()).toContain("not a rejection");
  });

  it("leaves the application record untouched", () => {
    const app = makeApp({ submittedAt: submittedDaysAgo(20) });
    const before = structuredClone(app);
    awaitingResponseSummary(app, NOW);
    waitingDays(app, NOW);
    classifyResponseHealth(9);
    expect(app).toEqual(before);
  });
});

describe("staleApplications", () => {
  const base = createInitialData().applications[0]!;
  const now = new Date("2026-12-04T12:00:00");
  const at = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

  it("lists only awaiting applications waiting 42+ days, longest first", () => {
    const apps = [
      { ...base, id: "a", submittedAt: at(50) },
      { ...base, id: "b", submittedAt: at(41) },
      { ...base, id: "c", submittedAt: at(90) },
      { ...base, id: "d", submittedAt: at(60), responseReceived: true },
      { ...base, id: "e", submittedAt: at(60), outcome: "rejected" as const },
      { ...base, id: "f", submittedAt: null },
    ];
    expect(staleApplications(apps, now).map((a) => a.id)).toEqual(["c", "a"]);
  });
});
