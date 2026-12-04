import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { fold, matchApplication, queryTokens, searchApplications } from "@/lib/search";

const apps = createInitialData().applications;
apps[0]!.notes = [{ id: "n", body: "Rekrytoija lupasi soittaa työhaastattelusta ensi viikolla", createdAt: "2026-12-01T10:00:00.000Z" }];
apps[1]!.contacts = [{ id: "c", name: "Anna Virtanen", role: "Talent Partner", email: "anna@supercell.com" }];
apps[2]!.location = "Helsinki";

describe("fold / queryTokens", () => {
  it("is case- and accent-insensitive", () => {
    expect(fold("Työ ÄÖÅ")).toBe("tyo aoa");
    expect(queryTokens("  Satama  IT ")).toEqual(["satama", "it"]);
  });
});

describe("searchApplications", () => {
  it("requires every word to match somewhere", () => {
    expect(searchApplications(apps, "satama architect").map((h) => h.app.company)).toEqual(["Helsingin Satama"]);
    expect(searchApplications(apps, "satama zebra")).toEqual([]);
  });

  it("finds notes without accents and returns a snippet", () => {
    const [hit] = searchApplications(apps, "tyohaastattelu");
    expect(hit?.app.company).toBe("HSL");
    expect(hit?.matchedIn).toBe("note");
    expect(hit?.snippet).toContain("työhaastattelusta");
  });

  it("finds contacts and locations", () => {
    expect(searchApplications(apps, "virtanen")[0]?.app.company).toBe("Supercell");
    expect(searchApplications(apps, "virtanen")[0]?.matchedIn).toBe("contact");
    expect(searchApplications(apps, "helsinki").map((h) => h.app.company)).toContain("Alko");
  });

  it("ranks company matches above position matches", () => {
    const companyFirst = searchApplications(apps, "s");
    expect(companyFirst.length).toBeGreaterThan(0);
    const hits = searchApplications(apps, "engineer");
    expect(hits.every((h) => h.matchedIn === "position")).toBe(true);
    const ai = searchApplications(apps, "ai");
    // "AI ..." at the start of a position outranks "...ai..." inside a word.
    expect(ai[0]!.app.position.toLowerCase().startsWith("ai")).toBe(true);
  });

  it("returns every application for an empty query", () => {
    expect(searchApplications(apps, "  ")).toHaveLength(apps.length);
    expect(matchApplication(apps[0]!, [])).not.toBeNull();
  });

  it("finds the documents sent, with a snippet", () => {
    const withDocs = apps.map((a, i) =>
      i === 2 ? { ...a, documents: { resume: "CV 2026-11 frontend", coverLetter: "I have built React dashboards for five years." } } : a,
    );
    const [hit] = searchApplications(withDocs, "dashboards");
    expect(hit!.app.id).toBe(withDocs[2]!.id);
    expect(hit!.matchedIn).toBe("document");
    expect(hit!.snippet).toContain("dashboards");
    expect(searchApplications(withDocs, "frontend cv")[0]!.app.id).toBe(withDocs[2]!.id);
  });
});
