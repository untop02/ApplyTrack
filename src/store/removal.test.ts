import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import {
  removeApplication,
  removeFollowUp,
  removeInterview,
  removeNested,
  restoreApplication,
  restoreFollowUp,
  restoreInterview,
  restoreNested,
} from "@/store/removal";
import type { StoreData } from "@/types";

function workspace(): StoreData {
  const data = createInitialData();
  const app = data.applications[1]!;
  app.notes = [
    { id: "n1", body: "first", createdAt: "2026-11-01T10:00:00.000Z" },
    { id: "n2", body: "second", createdAt: "2026-11-02T10:00:00.000Z" },
  ];
  app.contacts = [{ id: "c1", name: "Recruiter", role: "HR" }];
  data.interviews = [
    { id: "i1", applicationId: app.id, stage: "Phone screen", at: "2026-12-10T09:00:00.000Z", durationMin: 30, mode: "phone", interviewers: [], outcome: "pending" },
    { id: "i2", applicationId: "app_05", stage: "Onsite", at: "2026-12-11T09:00:00.000Z", durationMin: 60, mode: "onsite", interviewers: [], outcome: "pending" },
  ];
  data.followUps = [{ id: "f1", applicationId: app.id, type: "email", dueAt: "2026-12-12T09:00:00.000Z", done: false }];
  return data;
}

describe("application removal and undo", () => {
  it("removes the application with its interviews and follow-ups only", () => {
    const data = workspace();
    const { data: next, removed } = removeApplication(data, "app_02");
    expect(next.applications.map((a) => a.id)).not.toContain("app_02");
    expect(next.applications).toHaveLength(16);
    expect(next.interviews.map((i) => i.id)).toEqual(["i2"]);
    expect(next.followUps).toHaveLength(0);
    expect(removed?.index).toBe(1);
    expect(removed?.interviews.map((i) => i.id)).toEqual(["i1"]);
  });

  it("restores everything at the original position", () => {
    const data = workspace();
    const { data: next, removed } = removeApplication(data, "app_02");
    const restored = restoreApplication(next, removed!);
    expect(restored.applications.map((a) => a.id)).toEqual(data.applications.map((a) => a.id));
    expect(restored.applications[1]).toEqual(data.applications[1]);
    expect(restored.interviews.map((i) => i.id).sort()).toEqual(["i1", "i2"]);
    expect(restored.followUps).toEqual(data.followUps);
  });

  it("keeps edits made after the delete and never duplicates on repeated undo", () => {
    const data = workspace();
    const { data: next, removed } = removeApplication(data, "app_02");
    const edited = { ...next, profile: { ...next.profile, role: "Developer" } };
    const once = restoreApplication(edited, removed!);
    const twice = restoreApplication(once, removed!);
    expect(twice.profile.role).toBe("Developer");
    expect(twice.applications.filter((a) => a.id === "app_02")).toHaveLength(1);
    expect(twice.interviews.filter((i) => i.id === "i1")).toHaveLength(1);
  });

  it("is a no-op for unknown ids", () => {
    const data = workspace();
    const result = removeApplication(data, "nope");
    expect(result.data).toBe(data);
    expect(result.removed).toBeNull();
  });
});

describe("interview and follow-up removal and undo", () => {
  it("round-trips an interview", () => {
    const data = workspace();
    const { data: next, removed } = removeInterview(data, "i1");
    expect(next.interviews.map((i) => i.id)).toEqual(["i2"]);
    expect(restoreInterview(next, removed!).interviews.map((i) => i.id)).toEqual(["i1", "i2"]);
  });

  it("does not restore an interview whose application is gone", () => {
    const data = workspace();
    const { data: next, removed } = removeInterview(data, "i1");
    const withoutApp = removeApplication(next, "app_02").data;
    expect(restoreInterview(withoutApp, removed!).interviews.map((i) => i.id)).toEqual(["i2"]);
  });

  it("round-trips a follow-up", () => {
    const data = workspace();
    const { data: next, removed } = removeFollowUp(data, "f1");
    expect(next.followUps).toHaveLength(0);
    expect(restoreFollowUp(next, removed!).followUps).toEqual(data.followUps);
  });
});

describe("note and contact removal and undo", () => {
  it("round-trips a note in place", () => {
    const data = workspace();
    const { data: next, removed } = removeNested(data, "notes", "app_02", "n1");
    expect(next.applications[1]!.notes.map((n) => n.id)).toEqual(["n2"]);
    const restored = restoreNested(next, "notes", removed!);
    expect(restored.applications[1]!.notes.map((n) => n.id)).toEqual(["n1", "n2"]);
    expect(restoreNested(restored, "notes", removed!).applications[1]!.notes).toHaveLength(2);
  });

  it("round-trips a contact", () => {
    const data = workspace();
    const { data: next, removed } = removeNested(data, "contacts", "app_02", "c1");
    expect(next.applications[1]!.contacts).toHaveLength(0);
    expect(restoreNested(next, "contacts", removed!).applications[1]!.contacts).toEqual(data.applications[1]!.contacts);
  });
});

describe("bulk application removal", () => {
  it("restores several applications exactly in place with one undo", async () => {
    const { removeApplications, restoreApplications } = await import("@/store/removal");
    const data = workspace();
    const ids = ["app_05", "app_02", "app_17", "app_01"];
    const { data: next, removed } = removeApplications(data, ids);
    expect(next.applications).toHaveLength(13);
    expect(next.interviews.map((i) => i.id)).toEqual([]);
    const restored = restoreApplications(next, removed);
    expect(restored.applications.map((a) => a.id)).toEqual(data.applications.map((a) => a.id));
    expect(restored.interviews.map((i) => i.id).sort()).toEqual(["i1", "i2"]);
    expect(restored.followUps).toEqual(data.followUps);
  });
});
