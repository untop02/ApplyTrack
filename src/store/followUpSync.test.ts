import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { earliestOpenFollowUp, reconcileFollowUps, snoozedDueAt, syncNextFollowUp } from "@/store/followUpSync";
import type { FollowUp, StoreData } from "@/types";

const fu = (id: string, applicationId: string, dueAt: string, done = false): FollowUp => ({
  id,
  applicationId,
  type: "email",
  dueAt,
  done,
});

function withFollowUps(followUps: FollowUp[]): StoreData {
  const data = createInitialData();
  data.followUps = followUps;
  return data;
}

describe("earliestOpenFollowUp", () => {
  it("ignores done reminders and other applications", () => {
    const data = withFollowUps([
      fu("a", "app_01", "2026-12-20T12:00:00.000Z"),
      fu("b", "app_01", "2026-12-10T12:00:00.000Z", true),
      fu("c", "app_01", "2026-12-15T12:00:00.000Z"),
      fu("d", "app_02", "2026-12-01T12:00:00.000Z"),
    ]);
    expect(earliestOpenFollowUp(data, "app_01")).toBe("2026-12-15T12:00:00.000Z");
    expect(earliestOpenFollowUp(data, "app_03")).toBeUndefined();
  });
});

describe("syncNextFollowUp", () => {
  it("clears a stale date when the reminder is gone", () => {
    const data = withFollowUps([]);
    data.applications[0]!.nextFollowUp = "2026-11-01T12:00:00.000Z";
    const next = syncNextFollowUp(data, ["app_01"], "2026-12-04T10:00:00.000Z");
    expect(next.applications[0]!.nextFollowUp).toBeUndefined();
    expect(next.applications[0]!.updatedAt).toBe("2026-12-04T10:00:00.000Z");
  });

  it("keeps the earliest date when a later reminder is added", () => {
    const data = withFollowUps([fu("a", "app_01", "2026-12-10T12:00:00.000Z"), fu("b", "app_01", "2026-12-30T12:00:00.000Z")]);
    expect(syncNextFollowUp(data, ["app_01"]).applications[0]!.nextFollowUp).toBe("2026-12-10T12:00:00.000Z");
  });

  it("returns the same object when nothing changes and leaves other apps alone", () => {
    const data = withFollowUps([fu("a", "app_01", "2026-12-10T12:00:00.000Z")]);
    data.applications[0]!.nextFollowUp = "2026-12-10T12:00:00.000Z";
    data.applications[1]!.nextFollowUp = "2026-01-01T12:00:00.000Z";
    const next = syncNextFollowUp(data, ["app_01"]);
    expect(next).toBe(data);
    expect(next.applications[1]!.nextFollowUp).toBe("2026-01-01T12:00:00.000Z");
  });
});

describe("snoozedDueAt", () => {
  const now = new Date("2026-12-04T15:00:00");
  it("snoozes a future reminder from its own date", () => {
    const out = new Date(snoozedDueAt(new Date("2026-12-10T12:00:00").toISOString(), 3, now));
    expect([out.getFullYear(), out.getMonth() + 1, out.getDate(), out.getHours()]).toEqual([2026, 12, 13, 12]);
  });
  it("snoozes an overdue reminder from today", () => {
    const out = new Date(snoozedDueAt(new Date("2026-11-20T12:00:00").toISOString(), 1, now));
    expect([out.getMonth() + 1, out.getDate()]).toEqual([12, 5]);
  });
});

describe("reconcileFollowUps", () => {
  let n = 0;
  const makeId = () => `fu_new${++n}`;

  const workspace = () => {
    const data = createInitialData();
    data.applications = data.applications.slice(0, 4);
    return data;
  };

  it("leaves consistent data untouched", () => {
    const data = workspace();
    expect(reconcileFollowUps(data, makeId)).toBe(data);
  });

  it("turns a legacy date with no reminder into a real reminder", () => {
    const data = workspace();
    data.applications[0] = { ...data.applications[0]!, nextFollowUp: "2026-12-08T12:00:00.000Z" };
    const out = reconcileFollowUps(data, makeId);
    expect(out.followUps).toHaveLength(1);
    expect(out.followUps[0]).toMatchObject({ applicationId: "app_01", dueAt: "2026-12-08T12:00:00.000Z", done: false });
    expect(out.applications[0]!.nextFollowUp).toBe("2026-12-08T12:00:00.000Z");
    // Running again changes nothing.
    expect(reconcileFollowUps(out, makeId)).toBe(out);
  });

  it("clears a date whose reminders were all completed", () => {
    const data = workspace();
    data.applications[1] = { ...data.applications[1]!, nextFollowUp: "2026-11-20T12:00:00.000Z" };
    data.followUps = [{ id: "f1", applicationId: "app_02", type: "email", dueAt: "2026-11-20T12:00:00.000Z", done: true }];
    const out = reconcileFollowUps(data, makeId);
    expect(out.applications[1]!.nextFollowUp).toBeUndefined();
    expect(out.followUps).toEqual(data.followUps);
  });

  it("points at the earliest open reminder", () => {
    const data = workspace();
    data.applications[2] = { ...data.applications[2]!, nextFollowUp: "2026-11-01T12:00:00.000Z" };
    data.followUps = [
      { id: "f1", applicationId: "app_03", type: "email", dueAt: "2026-12-20T12:00:00.000Z", done: false },
      { id: "f2", applicationId: "app_03", type: "call", dueAt: "2026-12-10T12:00:00.000Z", done: false },
      { id: "f3", applicationId: "app_04", type: "call", dueAt: "2026-12-11T12:00:00.000Z", done: false },
    ];
    const out = reconcileFollowUps(data, makeId);
    expect(out.applications[2]!.nextFollowUp).toBe("2026-12-10T12:00:00.000Z");
    expect(out.applications[3]!.nextFollowUp).toBe("2026-12-11T12:00:00.000Z");
  });
});
