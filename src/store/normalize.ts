import type { Application, Contact, FollowUp, Interview, Note, StoreData, TimelineEvent } from "@/types";

/**
 * Defensive normalisation for workspace JSON coming from outside the app
 * (a Settings import, or another browser tab).
 *
 * The rule is additive: every field that is present is kept verbatim, only
 * missing required fields are filled with safe defaults so the UI can never
 * crash on a partial record. Entries that are not objects or lack a string
 * id cannot be addressed by the app and are dropped — the number dropped is
 * reported so the caller can tell the user.
 */

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const hasId = (v: unknown): v is Obj & { id: string } => isObj(v) && typeof v.id === "string" && v.id !== "";

export interface NormalizeResult {
  data: StoreData;
  /** Entries dropped because they could not be identified. */
  dropped: number;
}

function normalizeApplication(raw: Obj & { id: string }, nowIso: string): Application {
  const createdAt = str(raw.createdAt, nowIso);
  return {
    ...(raw as unknown as Application),
    id: raw.id,
    company: str(raw.company, "Unknown company"),
    position: str(raw.position, "Unknown position"),
    currency: str(raw.currency, "EUR"),
    status: raw.status === "tracked" ? "tracked" : "submitted",
    submissionConfirmed: typeof raw.submissionConfirmed === "boolean" ? raw.submissionConfirmed : raw.status !== "tracked",
    submittedAt: typeof raw.submittedAt === "string" ? raw.submittedAt : null,
    stage: (["awaiting_response", "screening", "interview", "offer"] as const).includes(raw.stage as never)
      ? (raw.stage as Application["stage"])
      : "awaiting_response",
    responseReceived: raw.responseReceived === true,
    outcome: (["rejected", "withdrawn", "no_response", "offer"] as const).includes(raw.outcome as never)
      ? (raw.outcome as Application["outcome"])
      : null,
    priority: (["low", "medium", "high"] as const).includes(raw.priority as never)
      ? (raw.priority as Application["priority"])
      : "medium",
    notes: arr(raw.notes).filter(hasId).map((n) => ({ ...(n as unknown as Note), body: str(n.body), createdAt: str(n.createdAt, createdAt) })),
    contacts: arr(raw.contacts).filter(hasId).map((c) => ({ ...(c as unknown as Contact), name: str(c.name, "Unnamed"), role: str(c.role) })),
    events: arr(raw.events)
      .filter(hasId)
      .filter((e) => typeof e.kind === "string" && typeof e.at === "string") as unknown as TimelineEvent[],
    createdAt,
    updatedAt: str(raw.updatedAt, createdAt),
    // Optional fields: kept when well-formed, dropped (never guessed) otherwise.
    deadline: typeof raw.deadline === "string" || raw.deadline === null ? (raw.deadline as string | null) : undefined,
    documents: normalizeDocuments(raw.documents),
  };
}

function normalizeDocuments(raw: unknown): Application["documents"] {
  if (!isObj(raw)) return undefined;
  const resume = typeof raw.resume === "string" ? raw.resume : undefined;
  const coverLetter = typeof raw.coverLetter === "string" ? raw.coverLetter : undefined;
  return resume !== undefined || coverLetter !== undefined ? { resume, coverLetter } : undefined;
}

export function normalizeStore(raw: StoreData, now = new Date()): NormalizeResult {
  const nowIso = now.toISOString();
  let dropped = 0;
  const keep = <T,>(list: unknown, map: (o: Obj & { id: string }) => T): T[] => {
    const all = arr(list);
    const valid = all.filter(hasId);
    dropped += all.length - valid.length;
    return valid.map(map);
  };

  const profile: Obj = isObj(raw.profile) ? raw.profile : {};
  const settings: Obj = isObj(raw.settings) ? raw.settings : {};

  const data: StoreData = {
    ...raw,
    version: 2,
    profile: {
      ...(profile as unknown as StoreData["profile"]),
      name: str(profile.name, "Unto Pulkkinen"),
      email: str(profile.email),
      role: str(profile.role),
      currency: str(profile.currency, "EUR"),
    },
    settings: {
      ...(settings as unknown as StoreData["settings"]),
      reduceMotion: (["system", "reduced", "full"] as const).includes(settings.reduceMotion as never)
        ? (settings.reduceMotion as StoreData["settings"]["reduceMotion"])
        : "system",
      defaultView: settings.defaultView === "kanban" ? "kanban" : "table",
    },
    applications: keep(raw.applications, (a) => normalizeApplication(a, nowIso)),
    interviews: keep(raw.interviews, (i) => ({
      ...(i as unknown as Interview),
      applicationId: str(i.applicationId),
      stage: str(i.stage, "Interview"),
      at: str(i.at, nowIso),
      durationMin: typeof i.durationMin === "number" ? i.durationMin : 45,
      mode: (["video", "phone", "onsite"] as const).includes(i.mode as never) ? (i.mode as Interview["mode"]) : "video",
      interviewers: arr(i.interviewers).filter((x): x is string => typeof x === "string"),
      ...(i.prep !== undefined && {
        prep: arr(i.prep)
          .filter(hasId)
          .map((p) => ({ id: p.id, label: str(p.label), done: p.done === true })),
      }),
      outcome: (["pending", "passed", "failed"] as const).includes(i.outcome as never)
        ? (i.outcome as Interview["outcome"])
        : "pending",
    })),
    followUps: keep(raw.followUps, (f) => ({
      ...(f as unknown as FollowUp),
      applicationId: str(f.applicationId),
      type: (["email", "call", "message", "task"] as const).includes(f.type as never) ? (f.type as FollowUp["type"]) : "task",
      dueAt: str(f.dueAt, nowIso),
      done: f.done === true,
    })),
  };
  return { data, dropped };
}
