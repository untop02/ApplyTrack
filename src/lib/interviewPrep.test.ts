import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { defaultPrep, meetingLink, prepProgress } from "@/lib/interviewPrep";
import { interviewToIcs } from "@/lib/ics";
import { normalizeStore } from "@/store/normalize";
import type { Interview } from "@/types";

const base: Interview = {
  id: "int_1",
  applicationId: "app_01",
  stage: "First interview",
  at: "2026-12-10T08:30:00.000Z",
  durationMin: 45,
  mode: "video",
  interviewers: [],
  outcome: "pending",
};

describe("interview prep", () => {
  it("tailors the last step to the format", () => {
    expect(defaultPrep("video").at(-1)!.label).toMatch(/meeting link/);
    expect(defaultPrep("onsite").at(-1)!.label).toMatch(/route/);
    expect(new Set(defaultPrep("phone").map((p) => p.id)).size).toBe(5);
  });

  it("counts progress, treating a missing list as empty", () => {
    expect(prepProgress(base)).toEqual({ done: 0, total: 0 });
    const prep = defaultPrep("video").map((p, i) => ({ ...p, done: i < 2 }));
    expect(prepProgress({ prep })).toEqual({ done: 2, total: 5 });
  });

  it("only treats web addresses as meeting links", () => {
    expect(meetingLink({ location: "https://meet.example.com/abc" })).toBe("https://meet.example.com/abc");
    expect(meetingLink({ location: "www.example.com/room" })).toBe("https://www.example.com/room");
    expect(meetingLink({ location: "Ratapihantie 6, Helsinki" })).toBeUndefined();
    expect(meetingLink({ location: "javascript:alert(1)" })).toBeUndefined();
    expect(meetingLink({})).toBeUndefined();
  });
});

describe("calendar export with a location", () => {
  const app = { ...createInitialData().applications[0]!, location: "Helsinki" };
  const unfold = (s: string) => s.replace(/\r\n /g, "");

  it("adds the meeting link as URL, LOCATION and in the description", () => {
    const ics = unfold(interviewToIcs({ ...base, location: "https://meet.example.com/abc" }, app));
    expect(ics).toContain("URL:https://meet.example.com/abc");
    expect(ics).toContain("LOCATION:https://meet.example.com/abc");
    expect(ics).toContain("Join: https://meet.example.com/abc");
  });

  it("prefers the interview address over the employer's city", () => {
    const ics = unfold(interviewToIcs({ ...base, mode: "onsite", location: "Ratapihantie 6" }, app));
    expect(ics).toContain("LOCATION:Ratapihantie 6");
    expect(ics).not.toContain("URL:");
    expect(unfold(interviewToIcs({ ...base, mode: "onsite" }, app))).toContain("LOCATION:Helsinki");
  });
});

describe("normalising interviews", () => {
  it("keeps prep items, repairs bad ones, and leaves old interviews without a list", () => {
    const data = createInitialData();
    data.interviews = [
      { ...base, prep: [{ id: "p1", label: "Research", done: true }, { label: "no id" }, { id: "p2" }] as never },
      { ...base, id: "int_2" },
    ];
    const { data: out } = normalizeStore(data);
    expect(out.interviews[0]!.prep).toEqual([
      { id: "p1", label: "Research", done: true },
      { id: "p2", label: "", done: false },
    ]);
    expect("prep" in out.interviews[1]!).toBe(false);
  });
});
