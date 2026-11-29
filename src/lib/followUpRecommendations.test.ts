import { describe, expect, it } from "vitest";
import {
  buildFollowUpPlan,
  FOLLOW_UP_RULES,
} from "@/lib/followUpRecommendations";
import type { Application, FollowUp, Interview } from "@/types";

/**
 * Fixed reference clock: Friday 20.11.2026, 09:00 local time.
 * Pinned below so the business-day expectations stay readable.
 */
const NOW = new Date(2026, 10, 20, 9, 0, 0);

/** ISO timestamp n calendar days before NOW, anchored at noon exactly like the store does. */
function isoDaysAgo(days: number): string {
  const d = new Date(NOW);
  d.setDate(d.getDate() - days);
  return toNoonIso(d);
}

/** Local noon ISO for a yyyy-MM-dd input — the app's own storage convention. */
function toNoonIso(d: Date): string {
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
    company: `Company ${sequence}`,
    position: "Developer",
    currency: "EUR",
    status: "submitted",
    submissionConfirmed: true,
    submittedAt: isoDaysAgo(0),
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

function makeFollowUp(overrides: Partial<FollowUp> = {}): FollowUp {
  sequence += 1;
  return {
    id: `fu_test${sequence}`,
    applicationId: "app_test1",
    type: "email",
    dueAt: isoDaysAgo(0),
    done: false,
    ...overrides,
  };
}

function makeInterview(overrides: Partial<Interview> = {}): Interview {
  sequence += 1;
  return {
    id: `int_test${sequence}`,
    applicationId: "app_test1",
    stage: "Technical interview",
    at: isoDaysAgo(0),
    durationMin: 45,
    mode: "video",
    interviewers: [],
    outcome: "pending",
    ...overrides,
  };
}

describe("FOLLOW_UP_RULES", () => {
  it("keeps the centrally configured baseline intervals", () => {
    expect(FOLLOW_UP_RULES.firstFollowUpDays).toBe(7);
    expect(FOLLOW_UP_RULES.businessDaysAfterCommunication).toBe(5);
    expect(FOLLOW_UP_RULES.businessDaysAfterInterview).toBe(3);
  });

  it("pins the reference weekday (20.11.2026 is a Friday)", () => {
    expect(NOW.getDay()).toBe(5);
  });
});

describe("first follow-up rule", () => {
  it("recommends the first follow-up 7 calendar days after submission", () => {
    const plan = buildFollowUpPlan({ applications: [makeApp({ submittedAt: isoDaysAgo(5) })], followUps: [], interviews: [] }, NOW);
    expect(plan.recommendations).toHaveLength(1);
    const rec = plan.recommendations[0]!;
    expect(rec.origin).toBe("first_followup");
    expect(rec.date).toBe("2026-11-22");
    expect(rec.timing).toBe("upcoming");
    expect(rec.priority).toBe("low");
    expect(rec.basisDate).toBe("2026-11-15");
    expect(rec.waitingDays).toBe(5);
    expect(rec.reason).toContain("7 days after submission");
  });

  it("marks the follow-up as due today exactly 7 days after submission", () => {
    const plan = buildFollowUpPlan({ applications: [makeApp({ submittedAt: isoDaysAgo(7) })], followUps: [], interviews: [] }, NOW);
    const rec = plan.recommendations[0]!;
    expect(rec.date).toBe("2026-11-20");
    expect(rec.timing).toBe("today");
    expect(rec.priority).toBe("medium");
  });

  it("reports an overdue recommendation once the date has passed", () => {
    const plan = buildFollowUpPlan({ applications: [makeApp({ submittedAt: isoDaysAgo(9) })], followUps: [], interviews: [] }, NOW);
    const rec = plan.recommendations[0]!;
    expect(rec.date).toBe("2026-11-18");
    expect(rec.timing).toBe("overdue");
    expect(rec.priority).toBe("high");
  });

  it("uses calendar days, not business days, for the first follow-up", () => {
    // Submitted Sunday 15.11. — 7 calendar days later is Sunday 22.11.,
    // even though no business days pass in between.
    const plan = buildFollowUpPlan({ applications: [makeApp({ submittedAt: isoDaysAgo(5) })], followUps: [], interviews: [] }, NOW);
    expect(plan.recommendations[0]!.date).toBe("2026-11-22");
  });
});

describe("application deadlines", () => {
  it("does not parse deadlines from free text — the baseline rule still applies", () => {
    const app = makeApp({
      submittedAt: isoDaysAgo(9),
      jobUrl: "https://example.com/apply",
      notes: [{ id: "note_1", body: "The advertisement closes on 1.12.2026", createdAt: NOW.toISOString() }],
    });
    const plan = buildFollowUpPlan({ applications: [app], followUps: [], interviews: [] }, NOW);
    const rec = plan.recommendations[0]!;
    expect(rec.origin).toBe("first_followup");
    expect(rec.date).toBe("2026-11-18");
  });
});

describe("recruiter communication rule", () => {
  it("postpones the follow-up to 5 business days after an employer response event", () => {
    const app = makeApp({
      submittedAt: isoDaysAgo(10),
      events: [{ id: "ev_1", kind: "response", at: isoDaysAgo(1), detail: "yes" }],
    });
    const plan = buildFollowUpPlan({ applications: [app], followUps: [], interviews: [] }, NOW);
    const rec = plan.recommendations[0]!;
    expect(rec.origin).toBe("after_communication");
    expect(rec.date).toBe("2026-11-26");
    expect(rec.timing).toBe("upcoming");
    expect(rec.basisDate).toBe("2026-11-19");
    expect(rec.reason).toContain("Employer response recorded on 19.11.2026");
    expect(rec.reason).toContain("5 business days");
  });

  it("waits 5 business days after the user's own completed outreach", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(14) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [makeFollowUp({ applicationId: app.id, done: true, type: "email", dueAt: isoDaysAgo(7) })],
        interviews: [],
      },
      NOW,
    );
    const rec = plan.recommendations[0]!;
    expect(rec.origin).toBe("after_communication");
    // Friday 13.11. + 5 business days = Friday 20.11. (the weekend is skipped)
    expect(rec.date).toBe("2026-11-20");
    expect(rec.timing).toBe("today");
    expect(rec.reason).toContain("You last contacted them on 13.11.2026");
  });

  it("does not count completed task records as communication", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(14) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [makeFollowUp({ applicationId: app.id, done: true, type: "task", dueAt: isoDaysAgo(7) })],
        interviews: [],
      },
      NOW,
    );
    const rec = plan.recommendations[0]!;
    expect(rec.origin).toBe("first_followup");
  });

  it("promised response dates recorded in notes do not move the date", () => {
    const app = makeApp({
      submittedAt: isoDaysAgo(9),
      notes: [{ id: "note_1", body: "Promised an answer by 25.11.2026", createdAt: NOW.toISOString() }],
    });
    const plan = buildFollowUpPlan({ applications: [app], followUps: [], interviews: [] }, NOW);
    const rec = plan.recommendations[0]!;
    expect(rec.date).toBe("2026-11-18");
    expect(rec.origin).toBe("first_followup");
  });
});

describe("interview rule", () => {
  it("recommends a check-in 3 business days after a past interview", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(30) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [],
        interviews: [makeInterview({ applicationId: app.id, at: isoDaysAgo(7), outcome: "pending" })],
      },
      NOW,
    );
    const rec = plan.recommendations[0]!;
    expect(rec.origin).toBe("after_interview");
    // Friday 13.11. + 3 business days = Wednesday 18.11.
    expect(rec.date).toBe("2026-11-18");
    expect(rec.timing).toBe("overdue");
    expect(rec.reason).toContain("Interview on 13.11.2026");
    expect(rec.reason).toContain("3 business days");
  });

  it("recommends a future check-in right after a recent interview", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(30) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [],
        interviews: [makeInterview({ applicationId: app.id, at: isoDaysAgo(1), outcome: "pending" })],
      },
      NOW,
    );
    const rec = plan.recommendations[0]!;
    // Thursday 19.11. + 3 business days = Tuesday 24.11.
    expect(rec.date).toBe("2026-11-24");
    expect(rec.timing).toBe("upcoming");
    expect(rec.priority).toBe("low");
  });

  it("prefers the interview rule over the submission baseline", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(30) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [],
        interviews: [makeInterview({ applicationId: app.id, at: isoDaysAgo(7), outcome: "passed" })],
      },
      NOW,
    );
    expect(plan.recommendations[0]!.origin).toBe("after_interview");
  });

  it("ignores failed interviews for the check-in rule", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(30) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [],
        interviews: [makeInterview({ applicationId: app.id, at: isoDaysAgo(7), outcome: "failed" })],
      },
      NOW,
    );
    expect(plan.recommendations[0]!.origin).toBe("first_followup");
  });
});

describe("exclusions and suppression", () => {
  it("suppresses recommendations when a follow-up is already scheduled in the future", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(9) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [makeFollowUp({ applicationId: app.id, dueAt: isoDaysAgo(-3) })],
        interviews: [],
      },
      NOW,
    );
    expect(plan.recommendations).toHaveLength(0);
    expect(plan.noAction).toHaveLength(0);
    expect(plan.counts.upcoming).toBe(1);
  });

  it("does not create a duplicate when an existing follow-up is overdue", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(20) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [makeFollowUp({ applicationId: app.id, dueAt: isoDaysAgo(3) })],
        interviews: [],
      },
      NOW,
    );
    expect(plan.recommendations).toHaveLength(0);
    expect(plan.counts.overdue).toBe(1);
  });

  it("excludes rejected, withdrawn and concluded applications entirely", () => {
    const apps = [
      makeApp({ outcome: "rejected" }),
      makeApp({ outcome: "withdrawn" }),
      makeApp({ outcome: "no_response" }),
      makeApp({ outcome: "offer" }),
    ];
    const plan = buildFollowUpPlan({ applications: apps, followUps: [], interviews: [] }, NOW);
    expect(plan.recommendations).toHaveLength(0);
    expect(plan.noAction).toHaveLength(0);
  });

  it("excludes applications with a recorded response", () => {
    const plan = buildFollowUpPlan(
      { applications: [makeApp({ responseReceived: true, submittedAt: isoDaysAgo(20) })], followUps: [], interviews: [] },
      NOW,
    );
    expect(plan.recommendations).toHaveLength(0);
    expect(plan.noAction).toHaveLength(0);
  });

  it("excludes applications that were never submitted", () => {
    const plan = buildFollowUpPlan(
      {
        applications: [makeApp({ status: "tracked", submissionConfirmed: false, submittedAt: null })],
        followUps: [],
        interviews: [],
      },
      NOW,
    );
    expect(plan.recommendations).toHaveLength(0);
    expect(plan.noAction).toHaveLength(0);
  });

  it("suppresses recommendations when an interview is upcoming", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(20) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [],
        interviews: [makeInterview({ applicationId: app.id, at: isoDaysAgo(-1), outcome: "pending" })],
      },
      NOW,
    );
    expect(plan.recommendations).toHaveLength(0);
    expect(plan.noAction).toHaveLength(1);
    expect(plan.noAction[0]!.kind).toBe("interview_scheduled");
    expect(plan.noAction[0]!.reason).toContain("21.11.2026");
  });
});

describe("missing and invalid dates", () => {
  it("routes awaiting applications without a submission date to no-action", () => {
    const plan = buildFollowUpPlan({ applications: [makeApp({ submittedAt: null })], followUps: [], interviews: [] }, NOW);
    expect(plan.recommendations).toHaveLength(0);
    expect(plan.noAction).toHaveLength(1);
    expect(plan.noAction[0]!.kind).toBe("missing_submission_date");
  });

  it("treats unparseable submission dates as missing", () => {
    const plan = buildFollowUpPlan({ applications: [makeApp({ submittedAt: "not-a-date" })], followUps: [], interviews: [] }, NOW);
    expect(plan.noAction[0]!.kind).toBe("missing_submission_date");
  });

  it("still recommends from a completed outreach when the submission date is missing", () => {
    const app = makeApp({ submittedAt: null });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [makeFollowUp({ applicationId: app.id, done: true, dueAt: isoDaysAgo(6) })],
        interviews: [],
      },
      NOW,
    );
    const rec = plan.recommendations[0]!;
    expect(rec.origin).toBe("after_communication");
    // Saturday 14.11. + 5 business days = Friday 20.11. (Mon-Fri).
    expect(rec.date).toBe("2026-11-20");
    expect(rec.timing).toBe("today");
    expect(rec.waitingDays).toBeNull();
  });

  it("ignores open follow-up records with unparseable dates", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(9) });
    const plan = buildFollowUpPlan(
      {
        applications: [app],
        followUps: [makeFollowUp({ applicationId: app.id, dueAt: "not-a-date" })],
        interviews: [],
      },
      NOW,
    );
    // The record cannot be placed on the calendar, so it neither suppresses
    // the recommendation nor lands in a bucket.
    expect(plan.recommendations).toHaveLength(1);
    expect(plan.counts).toEqual({ overdue: 0, today: 0, upcoming: 0 });
  });
});

describe("future submission dates", () => {
  it("clamps the waiting time and keeps the recommendation at the rule date", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(-2) });
    const plan = buildFollowUpPlan({ applications: [app], followUps: [], interviews: [] }, NOW);
    const rec = plan.recommendations[0]!;
    // Submission +7 calendar days, relative to the future submission date.
    expect(rec.timing).toBe("upcoming");
    expect(rec.waitingDays).toBe(0);
  });
});

describe("sorting and aggregates", () => {
  it("sorts overdue first, then today, then upcoming, by date within each", () => {
    const apps = [
      makeApp({ company: "Alpha", submittedAt: isoDaysAgo(30) }), // overdue, older
      makeApp({ company: "Beta", submittedAt: isoDaysAgo(9) }), // overdue, newer
      makeApp({ company: "Gamma", submittedAt: isoDaysAgo(7) }), // today
      makeApp({ company: "Delta", submittedAt: isoDaysAgo(5) }), // upcoming
    ];
    const plan = buildFollowUpPlan({ applications: apps, followUps: [], interviews: [] }, NOW);
    expect(plan.recommendations.map((r) => [r.company, r.date])).toEqual([
      ["Alpha", "2026-10-28"],
      ["Beta", "2026-11-18"],
      ["Gamma", "2026-11-20"],
      ["Delta", "2026-11-22"],
    ]);
  });

  it("produces one recommendation per application at most", () => {
    const apps = Array.from({ length: 5 }, () => makeApp({ submittedAt: isoDaysAgo(3) }));
    const plan = buildFollowUpPlan({ applications: apps, followUps: [], interviews: [] }, NOW);
    const ids = plan.recommendations.map((r) => r.applicationId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("counts records and recommendations in the same buckets the page shows", () => {
    const awaiting = makeApp({ submittedAt: isoDaysAgo(9) });
    const responded = makeApp({ responseReceived: true, submittedAt: isoDaysAgo(40) });
    const plan = buildFollowUpPlan(
      {
        applications: [awaiting, responded],
        followUps: [
          makeFollowUp({ applicationId: responded.id, dueAt: isoDaysAgo(2) }),
          makeFollowUp({ applicationId: responded.id, dueAt: isoDaysAgo(0), done: true }),
          makeFollowUp({ applicationId: responded.id, dueAt: isoDaysAgo(-4) }),
        ],
        interviews: [],
      },
      NOW,
    );
    expect(plan.counts.overdue).toBe(1);
    expect(plan.counts.today).toBe(0);
    expect(plan.counts.upcoming).toBe(1);
    expect(plan.recommendations).toHaveLength(1);
    expect(plan.recommendations[0]!.applicationId).toBe(awaiting.id);
  });
});

describe("leap year and month boundaries", () => {
  it("adds calendar days correctly across 29 February", () => {
    const app = makeApp({ submittedAt: "2028-02-23T12:00:00.000Z" });
    const now = new Date(2028, 2, 1, 9, 0, 0); // 1.3.2028
    const plan = buildFollowUpPlan({ applications: [app], followUps: [], interviews: [] }, now);
    const rec = plan.recommendations[0]!;
    // 23.2. + 7 calendar days lands on 1.3. in a leap year (29.2. exists).
    expect(rec.date).toBe("2028-03-01");
    expect(rec.timing).toBe("today");
  });
});

describe("honesty guards", () => {
  it("never mutates application, follow-up or interview records", () => {
    const app = makeApp({ submittedAt: isoDaysAgo(9) });
    const followUp = makeFollowUp({ applicationId: app.id, dueAt: isoDaysAgo(-3) });
    const interview = makeInterview({ applicationId: app.id, at: isoDaysAgo(-1) });
    const data = { applications: [app], followUps: [followUp], interviews: [interview] };
    const before = structuredClone(data);
    buildFollowUpPlan(data, NOW);
    expect(data).toEqual(before);
  });
});
