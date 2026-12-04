import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { applyQueue, deadlineInfo, deadlineLabel, deadlineOf } from "@/lib/deadlines";
import { buildApplicationInput } from "@/lib/jobImport";
import type { Application } from "@/types";

const NOW = new Date("2026-12-04T10:00:00");
const base = createInitialData().applications[0]!;
const tracked = (over: Partial<Application>): Application => ({
  ...base,
  status: "tracked",
  submissionConfirmed: false,
  ...over,
});

describe("deadlineOf", () => {
  it("prefers the user's own deadline, falls back to the imported one", () => {
    expect(deadlineOf(tracked({ deadline: "2026-12-10" }))).toBe("2026-12-10");
    expect(deadlineOf(tracked({ imported: { applicationDeadline: "2026-12-12" } }))).toBe("2026-12-12");
    expect(deadlineOf(tracked({ deadline: "2026-12-10", imported: { applicationDeadline: "2026-12-12" } }))).toBe("2026-12-10");
  });
  it("null clears an imported deadline; junk is ignored", () => {
    expect(deadlineOf(tracked({ deadline: null, imported: { applicationDeadline: "2026-12-12" } }))).toBeNull();
    expect(deadlineOf(tracked({ deadline: "soon" }))).toBeNull();
  });
});

describe("deadlineInfo", () => {
  it("classifies by calendar days", () => {
    expect(deadlineInfo(tracked({ deadline: "2026-12-04" }), NOW)?.tone).toBe("today");
    expect(deadlineInfo(tracked({ deadline: "2026-12-07" }), NOW)?.tone).toBe("soon");
    expect(deadlineInfo(tracked({ deadline: "2026-12-20" }), NOW)).toMatchObject({ tone: "later", days: 16 });
    expect(deadlineInfo(tracked({ deadline: "2026-12-01" }), NOW)).toMatchObject({ tone: "passed", label: "Closed 3 days ago" });
  });
  it("is not shown once the application is sent or concluded", () => {
    expect(deadlineInfo({ ...base, deadline: "2026-12-05" }, NOW)).toBeNull();
    expect(deadlineInfo(tracked({ deadline: "2026-12-05", outcome: "withdrawn" }), NOW)).toBeNull();
  });
  it("labels", () => {
    expect(deadlineLabel(1)).toBe("Closes tomorrow");
    expect(deadlineLabel(-1)).toBe("Closed yesterday");
  });
});

describe("applyQueue", () => {
  it("orders open deadlines first, then undated by priority, passed last", () => {
    const apps = [
      tracked({ id: "passed", deadline: "2026-12-01" }),
      tracked({ id: "nodate-low", priority: "low" }),
      tracked({ id: "later", deadline: "2026-12-20" }),
      tracked({ id: "nodate-high", priority: "high" }),
      tracked({ id: "soon", deadline: "2026-12-06" }),
      { ...base, id: "sent", deadline: "2026-12-05" },
    ];
    expect(applyQueue(apps, NOW).map((q) => q.app.id)).toEqual(["soon", "later", "nodate-high", "nodate-low", "passed"]);
  });
});

describe("import", () => {
  it("copies the advert's deadline onto the application", () => {
    const input = buildApplicationInput({
      company: "A",
      position: "B",
      applicationDeadline: "2026-12-31",
      requirements: [],
      qualifications: [],
      languageRequirements: [],
    } as never);
    expect(input.deadline).toBe("2026-12-31");
  });
});
