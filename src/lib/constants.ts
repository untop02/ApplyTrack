import type { Application, Outcome, Stage, WorkMode } from "@/types";

export interface StateMeta {
  label: string;
  /** solid dot / chart color */
  dot: string;
  /** hex for charts */
  hex: string;
  /** tinted badge classes */
  badge: string;
  /** soft tinted square (icons, avatars) */
  tint: string;
  order: number;
}

/* ── Stages (active recruitment) ─────────────────────── */

export const STAGES: Stage[] = ["awaiting_response", "screening", "interview", "offer"];

export const STAGE_META: Record<Stage, StateMeta> = {
  awaiting_response: {
    label: "Awaiting response",
    dot: "bg-amber-500",
    hex: "#d97706",
    badge: "bg-amber-50 text-amber-700",
    tint: "bg-amber-50 text-amber-600",
    order: 1,
  },
  screening: {
    label: "Screening",
    dot: "bg-teal-500",
    hex: "#0d9488",
    badge: "bg-teal-50 text-teal-700",
    tint: "bg-teal-50 text-teal-600",
    order: 2,
  },
  interview: {
    label: "Interview",
    dot: "bg-violet-500",
    hex: "#7c3aed",
    badge: "bg-violet-50 text-violet-700",
    tint: "bg-violet-50 text-violet-600",
    order: 3,
  },
  offer: {
    label: "Offer",
    dot: "bg-emerald-500",
    hex: "#059669",
    badge: "bg-emerald-50 text-emerald-700",
    tint: "bg-emerald-50 text-emerald-600",
    order: 4,
  },
};

/* ── Outcomes (concluded) ────────────────────────────── */

export const OUTCOMES: Exclude<Outcome, "offer">[] = ["rejected", "withdrawn", "no_response"];

export const OUTCOME_META: Record<Outcome, StateMeta> = {
  rejected: {
    label: "Rejected",
    dot: "bg-red-500",
    hex: "#dc2626",
    badge: "bg-red-50 text-red-600",
    tint: "bg-red-50 text-red-500",
    order: 5,
  },
  withdrawn: {
    label: "Withdrawn",
    dot: "bg-gray-400",
    hex: "#9ca3af",
    badge: "bg-gray-100 text-gray-600",
    tint: "bg-gray-100 text-gray-500",
    order: 6,
  },
  no_response: {
    label: "No response",
    dot: "bg-gray-400",
    hex: "#9ca3af",
    badge: "bg-gray-100 text-gray-600",
    tint: "bg-gray-100 text-gray-500",
    order: 7,
  },
  offer: {
    label: "Offer",
    dot: "bg-emerald-500",
    hex: "#059669",
    badge: "bg-emerald-50 text-emerald-700",
    tint: "bg-emerald-50 text-emerald-600",
    order: 4,
  },
};

/* ── Tracked (not yet submitted) ─────────────────────── */

export const TRACKED_META: StateMeta = {
  label: "Tracked",
  dot: "bg-gray-400",
  hex: "#a4a49c",
  badge: "bg-gray-100 text-gray-600",
  tint: "bg-gray-100 text-gray-500",
  order: 0,
};

/** Every state an application can visibly be in. */
export type CurrentState = "tracked" | Stage | Outcome;

/** Merged lookup for badges, charts and filters. */
export const STATE_META: Record<CurrentState, StateMeta> = {
  tracked: TRACKED_META,
  awaiting_response: STAGE_META.awaiting_response,
  screening: STAGE_META.screening,
  interview: STAGE_META.interview,
  offer: OUTCOME_META.offer,
  rejected: OUTCOME_META.rejected,
  withdrawn: OUTCOME_META.withdrawn,
  no_response: OUTCOME_META.no_response,
};

/** The state an application is currently in, for display and filtering. */
export function currentState(app: Application): CurrentState {
  return app.outcome ?? (app.status === "submitted" ? app.stage : "tracked");
}

/* ── Kanban columns ──────────────────────────────────── */

export const KANBAN_TRACKED = "tracked";
export const KANBAN_CONCLUDED = "concluded";

/**
 * The one Kanban column a card belongs to. Offers live in the Offer stage
 * column (reaching Offer also sets the "offer" outcome); other outcomes go
 * to Concluded, so no card is ever shown twice or not at all.
 */
export function kanbanColumn(app: Application): Stage | typeof KANBAN_TRACKED | typeof KANBAN_CONCLUDED {
  if (app.outcome === "offer") return "offer";
  if (app.outcome !== null) return KANBAN_CONCLUDED;
  if (app.status !== "submitted") return KANBAN_TRACKED;
  return app.stage;
}

export const CURRENT_STATE_ORDER: CurrentState[] = [
  "tracked",
  "awaiting_response",
  "screening",
  "interview",
  "offer",
  "rejected",
  "withdrawn",
  "no_response",
];

/* ── Other option lists ──────────────────────────────── */

export const SOURCES = ["LinkedIn", "Referral", "Company site", "Recruiter", "Job fair", "Other"];

export const INTERVIEW_STAGES = [
  "Recruiter call",
  "Phone screen",
  "Technical interview",
  "System design",
  "Take-home review",
  "Onsite",
  "Final round",
];

export const WORK_MODES: Array<{ value: WorkMode; label: string }> = [
  { value: "remote", label: "Remote" },
  { value: "hybrid", label: "Hybrid" },
  { value: "onsite", label: "On-site" },
];

export const WORK_MODE_LABEL: Record<WorkMode, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};

export const INTERVIEW_MODES: Array<{ value: "video" | "phone" | "onsite"; label: string }> = [
  { value: "video", label: "Video call" },
  { value: "phone", label: "Phone call" },
  { value: "onsite", label: "On-site" },
];

export const FOLLOW_UP_TYPES: Array<{ value: "email" | "call" | "message" | "task"; label: string }> = [
  { value: "email", label: "Email" },
  { value: "call", label: "Call" },
  { value: "message", label: "Message" },
  { value: "task", label: "Task" },
];

export const PRIORITIES: Array<{ value: "low" | "medium" | "high"; label: string }> = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export const CURRENCIES = ["EUR", "USD", "GBP"];
