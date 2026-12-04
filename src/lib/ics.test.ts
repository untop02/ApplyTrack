import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { icsDate, icsText, interviewToIcs } from "@/lib/ics";
import type { Interview } from "@/types";

const interview: Interview = {
  id: "int_1",
  applicationId: "app_01",
  stage: "Technical interview",
  at: "2026-12-10T08:30:00.000Z",
  durationMin: 45,
  mode: "onsite",
  interviewers: ["Anna Virtanen", "Mikko Korhonen"],
  notes: "Bring portfolio; ask about team",
  outcome: "pending",
};

describe("ics helpers", () => {
  it("formats UTC timestamps", () => {
    expect(icsDate("2026-12-10T08:30:00.000Z")).toBe("20261210T083000Z");
  });
  it("escapes text values", () => {
    expect(icsText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });
});

describe("interviewToIcs", () => {
  const app = { ...createInitialData().applications[0]!, location: "Helsinki, Ratapihantie 6" };
  const ics = interviewToIcs(interview, app, new Date("2026-12-04T10:00:00.000Z"));
  const unfolded = ics.replace(/\r\n /g, "");

  it("produces a single event with start, end and alarm", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(unfolded).toContain("DTSTART:20261210T083000Z");
    expect(unfolded).toContain("DTEND:20261210T091500Z");
    expect(unfolded).toContain("UID:int_1@applytrack.local");
    expect(unfolded).toContain("SUMMARY:Technical interview — HSL");
    expect(unfolded).toContain("TRIGGER:-PT1H");
    expect(unfolded).toContain("LOCATION:Helsinki\\, Ratapihantie 6");
    expect(unfolded).toContain("Interviewers: Anna Virtanen\\, Mikko Korhonen");
  });

  it("folds long lines to at most 75 octets", () => {
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});
