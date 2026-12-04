import type { Application, ApplicationInput, ImportedJobDetails, WorkMode } from "@/types";

/* ── The imported JSON shape ─────────────────────────────────────────── */

/**
 * A job advertisement parsed from the external JSON format. Optional fields
 * are normalised to null / empty arrays so consumers never need to
 * distinguish "missing" from "explicitly null".
 */
export interface ImportedJob {
  company: string;
  position: string;
  location: string | null;
  workArrangement: string | null;
  salary: string | null;
  employmentType: string | null;
  jobUrl: string | null;
  canonicalUrl: string | null;
  source: string | null;
  publishedAt: string | null;
  applicationDeadline: string | null;
  description: string | null;
  requirements: string[];
  qualifications: string[];
  languageRequirements: string[];
  notes: string | null;
}

export interface JobValidation {
  index: number;
  ok: boolean;
  /** Parsed job (fields that failed validation are null/empty). */
  job: ImportedJob | null;
  errors: string[];
  /** Non-blocking notes, e.g. unsupported extra fields. */
  warnings: string[];
}

export type ImportItemStatus = "valid" | "invalid" | "duplicate" | "possible_duplicate";

export interface ImportPlanItem {
  index: number;
  status: ImportItemStatus;
  job: ImportedJob | null;
  errors: string[];
  warnings: string[];
  /** The existing application this conflicts with, when duplicated. */
  duplicateOf: Application | null;
}

export interface ImportPlan {
  /** False when the pasted text could not be parsed as JSON at all. */
  ok: boolean;
  parseError: string | null;
  items: ImportPlanItem[];
}

export type DuplicateMatch =
  | { kind: "url"; application: Application }
  | { kind: "company_position"; application: Application };

const STRING_FIELDS = [
  "location",
  "workArrangement",
  "salary",
  "employmentType",
  "jobUrl",
  "canonicalUrl",
  "source",
  "description",
  "notes",
] as const;

const ARRAY_FIELDS = ["requirements", "qualifications", "languageRequirements"] as const;
const DATE_FIELDS = ["publishedAt", "applicationDeadline"] as const;

const KNOWN_FIELDS = new Set<string>(["company", "position", ...STRING_FIELDS, ...ARRAY_FIELDS, ...DATE_FIELDS]);

/* ── JSON extraction ─────────────────────────────────────────────────── */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  switch (typeof value) {
    case "string":
      return "a string";
    case "number":
      return "a number";
    case "boolean":
      return "a boolean";
    case "object":
      return "an object";
    default:
      return typeof value;
  }
}

/**
 * Candidate JSON substrings from pasted text, most specific first: a Markdown
 * code fence, the raw text itself, then the outermost {...} / [...] blocks
 * (handles prose wrapped around the JSON).
 */
function jsonCandidates(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const candidates: string[] = [];
  const fence = trimmed.match(/```[a-zA-Z0-9]*\s*\n?([\s\S]*?)\n?```/);
  if (fence?.[1]) candidates.push(fence[1].trim());
  candidates.push(trimmed);
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  const firstBracket = trimmed.indexOf("[");
  const lastBracket = trimmed.lastIndexOf("]");
  if (firstBracket !== -1 && lastBracket > firstBracket) candidates.push(trimmed.slice(firstBracket, lastBracket + 1));
  return candidates;
}

export type ParsedInput = { ok: true; entries: unknown[] } | { ok: false; error: string };

/** Parse pasted text into a list of job entries (one object, or an array). */
export function parseJobInput(raw: string): ParsedInput {
  const candidates = jsonCandidates(raw);
  if (candidates.length === 0) {
    return { ok: false, error: "Paste the job JSON first." };
  }
  let lastError: unknown = null;
  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) return { ok: false, error: "The JSON array is empty — include at least one job object." };
        return { ok: true, entries: parsed };
      }
      if (isRecord(parsed)) return { ok: true, entries: [parsed] };
      return { ok: false, error: `The JSON must be a job object or an array of job objects (got ${jsonType(parsed)}).` };
    } catch (error) {
      lastError = error;
    }
  }
  const message = lastError instanceof Error ? lastError.message : "could not be parsed";
  return {
    ok: false,
    error: `Invalid JSON: ${message}. Check for trailing commas, unquoted keys or missing quotes.`,
  };
}

/* ── Field validation ────────────────────────────────────────────────── */

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidDateString(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  // Day 0 of the following month = last day of `month`.
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function requiredString(value: unknown, field: string, errors: string[]): string {
  if (value === undefined || value === null || (typeof value === "string" && !value.trim())) {
    errors.push(`"${field}" is required and must be a non-empty string.`);
    return "";
  }
  if (typeof value !== "string") {
    errors.push(`"${field}" must be a string (got ${jsonType(value)}).`);
    return "";
  }
  return value.trim();
}

function optionalString(value: unknown, field: string, errors: string[]): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    errors.push(`"${field}" must be a string or null (got ${jsonType(value)}).`);
    return null;
  }
  const trimmed = value.trim();
  return trimmed || null;
}

function stringArray(value: unknown, field: string, errors: string[]): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    errors.push(`"${field}" must be an array of strings (got ${jsonType(value)}).`);
    return [];
  }
  const out: string[] = [];
  value.forEach((item, i) => {
    if (typeof item !== "string") {
      errors.push(`"${field}" must contain only strings — item ${i + 1} is ${jsonType(item)}.`);
      return;
    }
    const trimmed = item.trim();
    if (trimmed) out.push(trimmed);
  });
  return out;
}

function dateField(value: unknown, field: string, errors: string[]): string | null {
  if (value === undefined || value === null) return null;
  const raw = typeof value === "string" ? value.trim() : null;
  if (raw === null || !isValidDateString(raw)) {
    const got = raw !== null ? `"${raw}"` : jsonType(value);
    errors.push(`"${field}" must be a valid date in YYYY-MM-DD format (got ${got}).`);
    return null;
  }
  return raw;
}

function urlField(value: unknown, field: string, errors: string[]): string | null {
  if (value === undefined || value === null) return null;
  const raw = typeof value === "string" ? value.trim() : null;
  if (raw === null || !isValidHttpUrl(raw)) {
    const got = raw !== null ? `"${raw}"` : jsonType(value);
    errors.push(`"${field}" must be a valid http or https URL (got ${got}).`);
    return null;
  }
  return raw;
}

/** Validate a single JSON entry against the import format. */
export function validateJob(entry: unknown, index: number): JobValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isRecord(entry)) {
    return {
      index,
      ok: false,
      job: null,
      errors: [`Expected a JSON object for each job (got ${jsonType(entry)}).`],
      warnings,
    };
  }
  for (const key of Object.keys(entry)) {
    if (!KNOWN_FIELDS.has(key)) warnings.push(`Unsupported field "${key}" was ignored.`);
  }
  const company = requiredString(entry.company, "company", errors);
  const position = requiredString(entry.position, "position", errors);
  const job: ImportedJob = {
    company,
    position,
    location: optionalString(entry.location, "location", errors),
    workArrangement: optionalString(entry.workArrangement, "workArrangement", errors),
    salary: optionalString(entry.salary, "salary", errors),
    employmentType: optionalString(entry.employmentType, "employmentType", errors),
    jobUrl: urlField(entry.jobUrl, "jobUrl", errors),
    canonicalUrl: urlField(entry.canonicalUrl, "canonicalUrl", errors),
    source: optionalString(entry.source, "source", errors),
    publishedAt: dateField(entry.publishedAt, "publishedAt", errors),
    applicationDeadline: dateField(entry.applicationDeadline, "applicationDeadline", errors),
    description: optionalString(entry.description, "description", errors),
    requirements: stringArray(entry.requirements, "requirements", errors),
    qualifications: stringArray(entry.qualifications, "qualifications", errors),
    languageRequirements: stringArray(entry.languageRequirements, "languageRequirements", errors),
    notes: optionalString(entry.notes, "notes", errors),
  };
  return { index, ok: errors.length === 0, job, errors, warnings };
}

/* ── Mapping to the application model ────────────────────────────────── */

/** Map a free-text work arrangement onto the existing WorkMode when possible. */
export function workModeFromArrangement(value: string | null | undefined): WorkMode | undefined {
  if (!value) return undefined;
  const v = value.trim().toLowerCase();
  if (!v) return undefined;
  if (/^(on[- ]?site|on[- ]?prem|in[- ]?office|at[- ]?the[- ]?office|office)/.test(v)) return "onsite";
  if (/^hybrid/.test(v)) return "hybrid";
  if (/^remote/.test(v)) return "remote";
  return undefined;
}

function importedDetails(job: ImportedJob, workMode: WorkMode | undefined): ImportedJobDetails | undefined {
  const details: ImportedJobDetails = {
    workArrangement: workMode ? undefined : (job.workArrangement ?? undefined),
    employmentType: job.employmentType ?? undefined,
    canonicalUrl: job.canonicalUrl ?? undefined,
    salary: job.salary ?? undefined,
    publishedAt: job.publishedAt ?? undefined,
    applicationDeadline: job.applicationDeadline ?? undefined,
    description: job.description ?? undefined,
    requirements: job.requirements.length > 0 ? job.requirements : undefined,
    qualifications: job.qualifications.length > 0 ? job.qualifications : undefined,
    languageRequirements: job.languageRequirements.length > 0 ? job.languageRequirements : undefined,
    notes: job.notes ?? undefined,
  };
  const hasContent = Object.values(details).some((v) => v !== undefined);
  return hasContent ? details : undefined;
}

/**
 * Map an imported job onto the store's ApplicationInput. The application is
 * created in the stored state the UI renders as "Awaiting response" —
 * `status: "submitted"` with the `awaiting_response` stage, matching the
 * seed-data convention — with no submission date: the user records the
 * submission themselves.
 */
export function buildApplicationInput(job: ImportedJob): ApplicationInput {
  const workMode = workModeFromArrangement(job.workArrangement);
  return {
    company: job.company,
    position: job.position,
    location: job.location ?? undefined,
    workMode,
    source: job.source ?? undefined,
    jobUrl: job.jobUrl ?? undefined,
    status: "submitted",
    submissionConfirmed: true,
    submittedAt: null,
    stage: "awaiting_response",
    responseReceived: false,
    outcome: null,
    priority: "medium",
    deadline: job.applicationDeadline ?? undefined,
    imported: importedDetails(job, workMode),
  };
}

/* ── Duplicate detection ─────────────────────────────────────────────── */

function normalizeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const href = parsed.href;
    return href.endsWith("/") ? href.slice(0, -1) : href;
  } catch {
    return null;
  }
}

function labelKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Find an existing application that already contains this job: an exact URL
 * match (jobUrl or canonicalUrl, either side) means the same advertisement,
 * otherwise an identical company + position pair is a likely duplicate.
 */
export function findDuplicate(
  job: Pick<ImportedJob, "company" | "position" | "jobUrl" | "canonicalUrl">,
  existing: Application[],
): DuplicateMatch | null {
  const urls = new Set<string>();
  for (const url of [job.jobUrl, job.canonicalUrl]) {
    const normalized = normalizeUrl(url);
    if (normalized) urls.add(normalized);
  }
  if (urls.size > 0) {
    for (const app of existing) {
      const appUrls = [app.jobUrl, app.imported?.canonicalUrl];
      if (appUrls.some((url) => {
        const normalized = normalizeUrl(url);
        return normalized !== null && urls.has(normalized);
      })) {
        return { kind: "url", application: app };
      }
    }
  }
  const company = labelKey(job.company);
  const position = labelKey(job.position);
  if (!company || !position) return null;
  for (const app of existing) {
    if (labelKey(app.company) === company && labelKey(app.position) === position) {
      return { kind: "company_position", application: app };
    }
  }
  return null;
}

/* ── Import planning ─────────────────────────────────────────────────── */

/**
 * Parse and validate pasted text against the existing applications.
 * Pure: neither the existing applications nor the parsed entries are mutated.
 */
export function planImport(raw: string, existing: Application[]): ImportPlan {
  const parsed = parseJobInput(raw);
  if (!parsed.ok) {
    return { ok: false, parseError: parsed.error, items: [] };
  }
  const labelled = parsed.entries.length > 1;
  const prefix = (message: string, index: number) => (labelled ? `Job ${index + 1}: ${message}` : message);
  return {
    ok: true,
    parseError: null,
    items: parsed.entries.map((entry, index) => {
      const validation = validateJob(entry, index);
      const errors = validation.errors.map((e) => prefix(e, index));
      const warnings = validation.warnings.map((w) => prefix(w, index));
      if (!validation.ok || !validation.job) {
        return { index, status: "invalid" as const, job: validation.job, errors, warnings, duplicateOf: null };
      }
      const duplicate = findDuplicate(validation.job, existing);
      if (duplicate) {
        return {
          index,
          status: duplicate.kind === "url" ? ("duplicate" as const) : ("possible_duplicate" as const),
          job: validation.job,
          errors,
          warnings,
          duplicateOf: duplicate.application,
        };
      }
      return { index, status: "valid" as const, job: validation.job, errors, warnings, duplicateOf: null };
    }),
  };
}
