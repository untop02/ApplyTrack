import type { Application } from "@/types";

/**
 * Application search shared by the Applications list and the ⌘K palette.
 *
 * - Every word of the query must match somewhere (so "hsl developer" works).
 * - Case- and accent-insensitive: "tyo" finds "työ", "satama" finds "Satama".
 * - Searches company, position, location, source, notes, contacts, the
 *   documents sent (CV version, cover letter) and imported job text; results are ranked so company/position hits come first.
 */

export type MatchField = "company" | "position" | "location" | "source" | "note" | "contact" | "job" | "document";

export interface SearchHit {
  app: Application;
  score: number;
  /** Where the best non-title match was found, for a hint in the UI. */
  matchedIn: MatchField;
  /** Short excerpt around the match, for note / contact / job hits. */
  snippet?: string;
}

export function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function queryTokens(query: string): string[] {
  return fold(query).split(/\s+/).filter(Boolean);
}

interface Field {
  field: MatchField;
  text: string;
  weight: number;
}

function fieldsOf(app: Application): Field[] {
  const fields: Field[] = [
    { field: "company", text: app.company, weight: 10 },
    { field: "position", text: app.position, weight: 6 },
    { field: "location", text: app.location ?? "", weight: 3 },
    { field: "source", text: app.source ?? "", weight: 2 },
  ];
  for (const n of app.notes) fields.push({ field: "note", text: n.body, weight: 1 });
  for (const c of app.contacts) {
    fields.push({ field: "contact", text: [c.name, c.role, c.email].filter(Boolean).join(" · "), weight: 2 });
  }
  if (app.documents?.resume) fields.push({ field: "document", text: app.documents.resume, weight: 1 });
  if (app.documents?.coverLetter) fields.push({ field: "document", text: app.documents.coverLetter, weight: 1 });
  const job = app.imported;
  if (job) {
    const text = [job.description, job.employmentType, job.workArrangement, ...(job.requirements ?? []), ...(job.qualifications ?? [])]
      .filter(Boolean)
      .join(" ");
    if (text) fields.push({ field: "job", text, weight: 1 });
  }
  return fields;
}

function snippetAround(text: string, token: string): string {
  const folded = fold(text);
  const at = folded.indexOf(token);
  if (at < 0) return text.slice(0, 70);
  const start = Math.max(0, at - 24);
  const end = Math.min(text.length, at + token.length + 40);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).replace(/\s+/g, " ").trim()}${end < text.length ? "…" : ""}`;
}

/** Scores one application; null when some query word matches nothing. */
export function matchApplication(app: Application, tokens: string[]): SearchHit | null {
  if (tokens.length === 0) return { app, score: 0, matchedIn: "company" };
  const fields = fieldsOf(app).map((f) => ({ ...f, folded: fold(f.text) }));
  let score = 0;
  let best: { field: Field; token: string } | null = null;
  for (const token of tokens) {
    let tokenBest = 0;
    let tokenField: (typeof fields)[number] | null = null;
    for (const f of fields) {
      const i = f.folded.indexOf(token);
      if (i < 0) continue;
      // Matches at the start of the text or of a word rank higher.
      const boundary = i === 0 ? 2 : /[\s\-/(,.]/.test(f.folded[i - 1] ?? "") ? 1.5 : 1;
      const s = f.weight * boundary;
      if (s > tokenBest) {
        tokenBest = s;
        tokenField = f;
      }
    }
    if (!tokenField) return null;
    score += tokenBest;
    if (!best || tokenField.weight < best.field.weight) best = { field: tokenField, token };
  }
  const field = best!.field;
  const isTitle = field.field === "company" || field.field === "position";
  return {
    app,
    score,
    matchedIn: field.field,
    snippet: isTitle || field.field === "location" || field.field === "source" ? undefined : snippetAround(field.text, best!.token),
  };
}

export function searchApplications(apps: Application[], query: string): SearchHit[] {
  const tokens = queryTokens(query);
  const hits: SearchHit[] = [];
  for (const app of apps) {
    const hit = matchApplication(app, tokens);
    if (hit) hits.push(hit);
  }
  return tokens.length === 0
    ? hits
    : hits.sort((a, b) => b.score - a.score || a.app.company.localeCompare(b.app.company, "fi"));
}
