import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { STORAGE_KEY, loadStore, type StorageLike } from "@/store/storage";
import { buildApplicationInput, findDuplicate, planImport, validateJob, workModeFromArrangement } from "@/lib/jobImport";
import type { Application, StoreData } from "@/types";

const FULL_JOB = {
  company: "Acme Oy",
  position: "Senior Frontend Developer",
  location: "Helsinki",
  workArrangement: "Hybrid",
  salary: "60 000–72 000 EUR per year",
  employmentType: "Full-time",
  jobUrl: "https://jobs.example.com/listings/123",
  canonicalUrl: "https://jobs.example.com/listings/123?ref=aggregate",
  source: "Example Board",
  publishedAt: "2026-11-01",
  applicationDeadline: "2026-12-15",
  description: "You will build web things with a team.",
  requirements: ["5 years of React experience", "TypeScript"],
  qualifications: ["MSc preferred"],
  languageRequirements: ["Finnish B2", "English C1"],
  notes: "Mention the referral in the cover letter",
};

const MINIMAL_JOB = { company: "Beta Ab", position: "Backend Developer" };

function stubStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

function existingApp(partial: Partial<Application>): Application {
  return {
    id: "app_existing",
    company: "Existing Oy",
    position: "Developer",
    currency: "EUR",
    status: "tracked",
    submissionConfirmed: false,
    submittedAt: null,
    stage: "awaiting_response",
    responseReceived: false,
    outcome: null,
    priority: "medium",
    notes: [],
    contacts: [],
    events: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("planImport — single job object", () => {
  it("imports a complete JSON object with every field preserved", () => {
    const plan = planImport(JSON.stringify(FULL_JOB), []);
    expect(plan.ok).toBe(true);
    expect(plan.items).toHaveLength(1);
    const item = plan.items[0]!;
    expect(item.status).toBe("valid");
    expect(item.errors).toEqual([]);
    expect(item.job).toEqual({ ...FULL_JOB, requirements: [...FULL_JOB.requirements] });
    expect(item.job!.company).toBe("Acme Oy");
    expect(item.job!.salary).toBe("60 000–72 000 EUR per year");
    expect(item.job!.requirements).toEqual(["5 years of React experience", "TypeScript"]);
    expect(item.job!.qualifications).toEqual(["MSc preferred"]);
    expect(item.job!.languageRequirements).toEqual(["Finnish B2", "English C1"]);
    expect(item.job!.notes).toBe("Mention the referral in the cover letter");
  });

  it("maps the imported job onto the existing application model", () => {
    const plan = planImport(JSON.stringify(FULL_JOB), []);
    const input = buildApplicationInput(plan.items[0]!.job!);
    expect(input.company).toBe("Acme Oy");
    expect(input.position).toBe("Senior Frontend Developer");
    expect(input.location).toBe("Helsinki");
    expect(input.workMode).toBe("hybrid");
    expect(input.source).toBe("Example Board");
    expect(input.jobUrl).toBe("https://jobs.example.com/listings/123");
    // Everything without a core column is kept in the imported details object.
    expect(input.imported).toMatchObject({
      employmentType: "Full-time",
      canonicalUrl: "https://jobs.example.com/listings/123?ref=aggregate",
      salary: "60 000–72 000 EUR per year",
      publishedAt: "2026-11-01",
      applicationDeadline: "2026-12-15",
      description: "You will build web things with a team.",
      requirements: ["5 years of React experience", "TypeScript"],
      qualifications: ["MSc preferred"],
      languageRequirements: ["Finnish B2", "English C1"],
      notes: "Mention the referral in the cover letter",
    });
    // workArrangement mapped onto workMode, so it is not duplicated.
    expect(input.imported!.workArrangement).toBeUndefined();
  });

  it("handles explicit null values in every optional field", () => {
    const job = {
      company: "Acme Oy",
      position: "Developer",
      location: null,
      workArrangement: null,
      salary: null,
      employmentType: null,
      jobUrl: null,
      canonicalUrl: null,
      source: null,
      publishedAt: null,
      applicationDeadline: null,
      description: null,
      requirements: null,
      qualifications: null,
      languageRequirements: null,
      notes: null,
    };
    const plan = planImport(JSON.stringify(job), []);
    expect(plan.ok).toBe(true);
    const item = plan.items[0]!;
    expect(item.status).toBe("valid");
    expect(item.job!.location).toBeNull();
    expect(item.job!.requirements).toEqual([]);
    const input = buildApplicationInput(item.job!);
    expect(input.location).toBeUndefined();
    expect(input.workMode).toBeUndefined();
    expect(input.imported).toBeUndefined();
  });

  it("accepts an object with only the required fields", () => {
    const plan = planImport(JSON.stringify(MINIMAL_JOB), []);
    expect(plan.ok).toBe(true);
    expect(plan.items[0]!.status).toBe("valid");
    expect(plan.items[0]!.job).toMatchObject({ company: "Beta Ab", position: "Backend Developer" });
  });

  it("normalises empty strings and empty arrays without errors", () => {
    const plan = planImport(
      JSON.stringify({ company: "Acme Oy", position: "Dev", location: "", requirements: [], qualifications: [] }),
      [],
    );
    expect(plan.items[0]!.status).toBe("valid");
    expect(plan.items[0]!.job!.location).toBeNull();
    expect(plan.items[0]!.job!.requirements).toEqual([]);
  });

  it("warns about unsupported extra fields instead of failing", () => {
    const plan = planImport(JSON.stringify({ ...MINIMAL_JOB, referralCode: "X1" }), []);
    expect(plan.items[0]!.status).toBe("valid");
    expect(plan.items[0]!.warnings.join(" ")).toContain("referralCode");
  });
});

describe("planImport — JSON tolerances", () => {
  it("accepts JSON wrapped in Markdown code fences", () => {
    const fenced = "```json\n" + JSON.stringify(FULL_JOB, null, 2) + "\n```";
    const plan = planImport(fenced, []);
    expect(plan.ok).toBe(true);
    expect(plan.items[0]!.job!.company).toBe("Acme Oy");
  });

  it("accepts JSON embedded in surrounding prose", () => {
    const wrapped = "Here is the structured job JSON you asked for:\n" + JSON.stringify(FULL_JOB) + "\nLet me know if you need changes.";
    const plan = planImport(wrapped, []);
    expect(plan.ok).toBe(true);
    expect(plan.items[0]!.job!.position).toBe("Senior Frontend Developer");
  });
});

describe("planImport — multiple jobs", () => {
  it("imports an array of jobs in order", () => {
    const plan = planImport(JSON.stringify([FULL_JOB, MINIMAL_JOB]), []);
    expect(plan.ok).toBe(true);
    expect(plan.items).toHaveLength(2);
    expect(plan.items.map((i) => i.status)).toEqual(["valid", "valid"]);
    expect(plan.items[0]!.job!.company).toBe("Acme Oy");
    expect(plan.items[1]!.job!.company).toBe("Beta Ab");
  });

  it("reports per-job failures without losing the valid jobs", () => {
    const plan = planImport(JSON.stringify([FULL_JOB, { position: "No company" }, "not an object"]), []);
    expect(plan.ok).toBe(true);
    expect(plan.items).toHaveLength(3);
    expect(plan.items[0]!.status).toBe("valid");
    expect(plan.items[1]!.status).toBe("invalid");
    expect(plan.items[1]!.errors.join(" ")).toContain("Job 2");
    expect(plan.items[1]!.errors.join(" ")).toContain("company");
    expect(plan.items[2]!.status).toBe("invalid");
  });

  it("rejects an empty array with an actionable message", () => {
    const plan = planImport("[]", []);
    expect(plan.ok).toBe(false);
    expect(plan.parseError).toContain("empty");
  });
});

describe("planImport — syntax and field errors", () => {
  it("rejects invalid JSON with an actionable message", () => {
    const plan = planImport("{company: Acme}", []);
    expect(plan.ok).toBe(false);
    expect(plan.parseError).toContain("Invalid JSON");
  });

  it("rejects non-object payloads", () => {
    expect(planImport('"just a string"', []).ok).toBe(false);
    expect(planImport("42", []).ok).toBe(false);
  });

  it("requires company", () => {
    const plan = planImport(JSON.stringify({ position: "Developer" }), []);
    expect(plan.items[0]!.status).toBe("invalid");
    expect(plan.items[0]!.errors.join(" ")).toContain("company");
  });

  it("requires position", () => {
    const plan = planImport(JSON.stringify({ company: "Acme Oy" }), []);
    expect(plan.items[0]!.status).toBe("invalid");
    expect(plan.items[0]!.errors.join(" ")).toContain("position");
  });

  it("rejects invalid date formats, including impossible calendar dates", () => {
    for (const bad of ["01.11.2026", "2026/11/01", "2026-13-01", "2026-02-30", "2026-11"]) {
      const validation = validateJob({ company: "A", position: "B", publishedAt: bad }, 0);
      expect(validation.ok, bad).toBe(false);
      expect(validation.errors.join(" "), bad).toContain("YYYY-MM-DD");
    }
  });

  it("rejects malformed URLs", () => {
    for (const bad of ["jobs.example.com/listings", "ftp://example.com/job", "https://", "not a url"]) {
      const validation = validateJob({ company: "A", position: "B", jobUrl: bad }, 0);
      expect(validation.ok, bad).toBe(false);
      expect(validation.errors.join(" "), bad).toContain("jobUrl");
    }
  });

  it("rejects array fields that contain non-strings", () => {
    const validation = validateJob({ company: "A", position: "B", requirements: [5, "React"] }, 0);
    expect(validation.ok).toBe(false);
    expect(validation.errors.join(" ")).toContain("requirements");
    expect(validation.errors.join(" ")).toContain("item 1");
  });

  it("rejects array fields that are not arrays", () => {
    const validation = validateJob({ company: "A", position: "B", qualifications: "MSc" }, 0);
    expect(validation.ok).toBe(false);
    expect(validation.errors.join(" ")).toContain("qualifications");
  });

  it("rejects wrong scalar types with a clear message", () => {
    const validation = validateJob({ company: "A", position: "B", salary: 5000 }, 0);
    expect(validation.ok).toBe(false);
    expect(validation.errors.join(" ")).toContain("salary");
    expect(validation.errors.join(" ")).toContain("a number");
  });
});

describe("duplicate detection", () => {
  it("flags an exact jobUrl match as an already-imported duplicate", () => {
    const existing = [existingApp({ id: "app_1", jobUrl: "https://jobs.example.com/listings/123" })];
    const plan = planImport(JSON.stringify(FULL_JOB), existing);
    expect(plan.items[0]!.status).toBe("duplicate");
    expect(plan.items[0]!.duplicateOf!.id).toBe("app_1");
  });

  it("matches URLs regardless of a trailing slash", () => {
    const existing = [existingApp({ jobUrl: "https://jobs.example.com/listings/123/" })];
    const plan = planImport(JSON.stringify(FULL_JOB), existing);
    expect(plan.items[0]!.status).toBe("duplicate");
  });

  it("matches the canonical URL against an existing imported canonical URL", () => {
    const existing = [
      existingApp({
        jobUrl: "https://jobs.example.com/listings/999",
        imported: { canonicalUrl: "https://jobs.example.com/listings/123?ref=aggregate" },
      }),
    ];
    const plan = planImport(JSON.stringify(FULL_JOB), existing);
    expect(plan.items[0]!.status).toBe("duplicate");
  });

  it("flags the same company and position with a different URL as a possible duplicate", () => {
    const existing = [
      existingApp({ id: "app_1", company: "acme oy", position: "Senior  Frontend Developer", jobUrl: "https://other.example.com/x" }),
    ];
    const plan = planImport(JSON.stringify(FULL_JOB), existing);
    expect(plan.items[0]!.status).toBe("possible_duplicate");
    expect(plan.items[0]!.duplicateOf!.id).toBe("app_1");
  });

  it("does not flag different jobs", () => {
    const existing = [existingApp({ company: "Gamma Oy", position: "Designer" })];
    const plan = planImport(JSON.stringify(FULL_JOB), existing);
    expect(plan.items[0]!.status).toBe("valid");
  });

  it("findDuplicate is usable directly", () => {
    const job = { ...MINIMAL_JOB, jobUrl: null, canonicalUrl: null, location: null, workArrangement: null, salary: null, employmentType: null, source: null, publishedAt: null, applicationDeadline: null, description: null, requirements: [], qualifications: [], languageRequirements: [], notes: null };
    const match = findDuplicate(job, [existingApp({ company: "Beta Ab", position: "Backend Developer" })]);
    expect(match?.kind).toBe("company_position");
  });
});

describe("status and dates on import", () => {
  it("creates applications in the stored Awaiting response state", () => {
    const plan = planImport(JSON.stringify(FULL_JOB), []);
    const input = buildApplicationInput(plan.items[0]!.job!);
    expect(input.status).toBe("submitted");
    expect(input.submissionConfirmed).toBe(true);
    expect(input.submittedAt).toBeNull();
    expect(input.stage).toBe("awaiting_response");
    expect(input.responseReceived).toBe(false);
    expect(input.outcome).toBeNull();
  });

  it("never invents a submission date even when the ad has dates", () => {
    const plan = planImport(JSON.stringify({ ...FULL_JOB, publishedAt: "2026-11-01", applicationDeadline: "2026-12-15" }), []);
    const input = buildApplicationInput(plan.items[0]!.job!);
    expect(input.submittedAt).toBeNull();
    // The advertisement dates are preserved as imported details only.
    expect(input.imported!.publishedAt).toBe("2026-11-01");
    expect(input.imported!.applicationDeadline).toBe("2026-12-15");
  });
});

describe("work arrangement mapping", () => {
  it("maps common phrasings onto the existing WorkMode values", () => {
    expect(workModeFromArrangement("On-site")).toBe("onsite");
    expect(workModeFromArrangement("onsite")).toBe("onsite");
    expect(workModeFromArrangement("Remote")).toBe("remote");
    expect(workModeFromArrangement("Hybrid (2 days in office)")).toBe("hybrid");
    expect(workModeFromArrangement(null)).toBeUndefined();
  });

  it("keeps unrecognised arrangements as raw text in the imported details", () => {
    const plan = planImport(JSON.stringify({ ...MINIMAL_JOB, workArrangement: "2 days remote per week" }), []);
    const input = buildApplicationInput(plan.items[0]!.job!);
    expect(input.workMode).toBeUndefined();
    expect(input.imported!.workArrangement).toBe("2 days remote per week");
  });
});

describe("persistence", () => {
  it("preserves imported details through a storage save/reload cycle", () => {
    const plan = planImport(JSON.stringify(FULL_JOB), []);
    const input = buildApplicationInput(plan.items[0]!.job!);
    const now = "2026-11-25T10:00:00.000Z";
    const importedApp: Application = {
      ...input,
      currency: "EUR",
      submittedAt: null,
      id: "app_imported",
      notes: [],
      contacts: [],
      events: [],
      createdAt: now,
      updatedAt: now,
    };
    const store: StoreData = createInitialData();
    store.applications.unshift(importedApp);

    const storage = stubStorage({ [STORAGE_KEY]: JSON.stringify(store) });
    const reloaded = loadStore(storage);
    const reloadedApp = reloaded.applications.find((a) => a.id === "app_imported");
    expect(reloadedApp).toBeDefined();
    expect(reloadedApp!.imported).toEqual(importedApp.imported);
    expect(reloadedApp!.jobUrl).toBe("https://jobs.example.com/listings/123");
    expect(reloadedApp!.source).toBe("Example Board");
    expect(reloadedApp!.status).toBe("submitted");
    expect(reloadedApp!.submittedAt).toBeNull();
  });

  it("keeps existing applications unchanged by an import plan", () => {
    const store = createInitialData();
    const snapshot = JSON.stringify(store.applications);
    planImport(JSON.stringify([FULL_JOB, MINIMAL_JOB]), store.applications);
    expect(JSON.stringify(store.applications)).toBe(snapshot);
  });

  it("loads older records without imported details untouched", () => {
    const store = createInitialData();
    const storage = stubStorage({ [STORAGE_KEY]: JSON.stringify(store) });
    const reloaded = loadStore(storage);
    expect(reloaded.applications).toHaveLength(17);
    expect(reloaded.applications.every((a) => a.imported === undefined)).toBe(true);
  });
});
