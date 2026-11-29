/** Recruitment status of an application in the user's own workflow. */
export type AppStatus = "tracked" | "submitted";

/** Active recruitment stage — only meaningful once submitted. */
export type Stage = "awaiting_response" | "screening" | "interview" | "offer";

/** Concluded outcome of a recruitment process. */
export type Outcome = "rejected" | "withdrawn" | "no_response" | "offer";

export type WorkMode = "remote" | "hybrid" | "onsite";

export type Priority = "low" | "medium" | "high";

export type FollowUpType = "email" | "call" | "message" | "task";

export type InterviewMode = "video" | "phone" | "onsite";

export type InterviewOutcome = "pending" | "passed" | "failed";

export type EventKind = "submitted" | "stage" | "outcome" | "response" | "interview" | "note";

/** A real, user-recorded update in an application's history. */
export interface TimelineEvent {
  id: string;
  kind: EventKind;
  at: string;
  /** Stage id, outcome id or free text depending on kind. */
  detail?: string;
}

export interface Note {
  id: string;
  body: string;
  createdAt: string;
}

export interface Contact {
  id: string;
  name: string;
  role: string;
  email?: string;
  phone?: string;
}

/** Structured details carried over from an imported job advertisement.
 *  Every field is optional so existing saved records remain valid without
 *  any migration; fields that mapped onto core Application columns (company,
 *  position, location, workMode, source, jobUrl) are not duplicated here. */
export interface ImportedJobDetails {
  /** Raw arrangement text, kept only when it did not map to a WorkMode. */
  workArrangement?: string;
  employmentType?: string;
  canonicalUrl?: string;
  /** Original salary text including its unit, kept verbatim. */
  salary?: string;
  publishedAt?: string;
  applicationDeadline?: string;
  description?: string;
  requirements?: string[];
  qualifications?: string[];
  languageRequirements?: string[];
  notes?: string;
}

export interface Application {
  id: string;
  company: string;
  position: string;
  location?: string;
  workMode?: WorkMode;
  salaryMin?: number;
  salaryMax?: number;
  currency: string;
  status: AppStatus;
  /** True once the user confirms the application was actually sent. */
  submissionConfirmed: boolean;
  /** Null until the user enters the real submission date. */
  submittedAt: string | null;
  stage: Stage;
  responseReceived: boolean;
  outcome: Outcome | null;
  source?: string;
  jobUrl?: string;
  /** Present when the application was created through JSON import. */
  imported?: ImportedJobDetails;
  priority: Priority;
  nextFollowUp?: string;
  notes: Note[];
  contacts: Contact[];
  events: TimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface Interview {
  id: string;
  applicationId: string;
  stage: string;
  at: string;
  durationMin: number;
  mode: InterviewMode;
  interviewers: string[];
  notes?: string;
  outcome: InterviewOutcome;
}

export interface FollowUp {
  id: string;
  applicationId: string;
  type: FollowUpType;
  dueAt: string;
  note?: string;
  done: boolean;
}

export interface Profile {
  name: string;
  email: string;
  role: string;
  currency: string;
}

export interface Settings {
  reduceMotion: "system" | "reduced" | "full";
  defaultView: "table" | "kanban";
}

export interface StoreData {
  version: number;
  profile: Profile;
  settings: Settings;
  applications: Application[];
  interviews: Interview[];
  followUps: FollowUp[];
}

export type ApplicationInput = Omit<
  Application,
  "id" | "notes" | "contacts" | "events" | "createdAt" | "updatedAt" | "currency"
> & { currency?: string };

export type InterviewInput = Omit<Interview, "id" | "outcome"> & { outcome?: InterviewOutcome };
