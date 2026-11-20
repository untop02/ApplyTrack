import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";

const EXPECTED: Array<[string, string]> = [
  ["HSL", "Digital Growth Developer"],
  ["Supercell", "Audiovisual Support Intern"],
  ["Alko", "Service Manager"],
  ["Helsingin Satama", "IT Architect"],
  ["ECHA / Manpower", "ICT / Data Support"],
  ["S-Pankki", "IT Analyst"],
  ["Danfoss", "Application Software Engineer"],
  ["With Skill Tech Oy / GarageSoft", "Customer Support and Implementation Specialist"],
  ["Gapps", "AI Solutions Engineer"],
  ["HelsinkiTech", "AI Software Engineer (Agentic AI), Freelance"],
  ["BCG Platinion", "AI Tech Consultant"],
  ["OP Pohjola", "Software Developer, CIDA"],
  ["Zalando", "Fullstack Engineer"],
  ["Tilastokeskus", "Machine Learning and AI Specialist"],
  ["Edenred", "IT Support Specialist"],
  ["Emsec", "Security Systems Installer"],
  ["Museovirasto", "Security Manager"],
];

describe("createInitialData", () => {
  const data = createInitialData();

  it("contains exactly 17 applications in the confirmed order", () => {
    expect(data.applications).toHaveLength(17);
    expect(data.applications.map((a) => [a.company, a.position])).toEqual(EXPECTED);
  });

  it("has no duplicate companies or applications", () => {
    const keys = data.applications.map((a) => `${a.company}|${a.position}`);
    expect(new Set(keys).size).toBe(17);
    expect(data.applications.filter((a) => a.company === "HelsinkiTech")).toHaveLength(1);
  });

  it("marks every application as submitted and awaiting a response", () => {
    for (const app of data.applications) {
      expect(app.status).toBe("submitted");
      expect(app.stage).toBe("awaiting_response");
      expect(app.submissionConfirmed).toBe(true);
      expect(app.responseReceived).toBe(false);
      expect(app.outcome).toBeNull();
    }
  });

  it("invents no dates, events, notes, contacts or salaries", () => {
    for (const app of data.applications) {
      expect(app.submittedAt).toBeNull();
      expect(app.events).toEqual([]);
      expect(app.notes).toEqual([]);
      expect(app.contacts).toEqual([]);
      expect(app.salaryMin).toBeUndefined();
      expect(app.salaryMax).toBeUndefined();
      expect(app.nextFollowUp).toBeUndefined();
      expect(app.location).toBeUndefined();
      expect(app.source).toBeUndefined();
    }
  });

  it("starts with zero interviews and zero follow-ups", () => {
    expect(data.interviews).toEqual([]);
    expect(data.followUps).toEqual([]);
  });

  it("profiles the app for Unto Pulkkinen in EUR without invented details", () => {
    expect(data.profile.name).toBe("Unto Pulkkinen");
    expect(data.profile.currency).toBe("EUR");
    expect(data.profile.email).toBe("");
    expect(data.profile.role).toBe("");
  });

  it("uses stable ids and store version 2", () => {
    expect(data.version).toBe(2);
    expect(data.applications.map((a) => a.id)).toEqual(
      EXPECTED.map((_, i) => `app_${String(i + 1).padStart(2, "0")}`),
    );
  });
});
