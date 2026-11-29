import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { addDays, startOfDay } from "date-fns";
import { isValidStore, loadStore, STORAGE_KEY } from "@/store/storage";
import { uid } from "@/lib/utils";
import type {
  Application,
  ApplicationInput,
  Contact,
  FollowUp,
  Interview,
  InterviewInput,
  Note,
  Outcome,
  Profile,
  Settings,
  Stage,
  StoreData,
  TimelineEvent,
} from "@/types";

export interface ApplicationPatch {
  nextFollowUp?: string | undefined;
  [key: string]: unknown;
}

interface StoreApi {
  data: StoreData;
  addApplication(input: ApplicationInput): Application;
  updateApplication(id: string, patch: Partial<Application>): void;
  deleteApplication(id: string): void;
  /** Confirm submission, optionally with the real date (null clears it). */
  recordSubmission(id: string, date: string | null): void;
  /** Move to a recruitment stage; promotes tracked → submitted, offer sets the outcome. */
  setStage(id: string, stage: Stage): void;
  /** Conclude the process; null re-opens it. */
  setOutcome(id: string, outcome: Outcome | null): void;
  setResponseReceived(id: string, value: boolean): void;
  addNote(applicationId: string, body: string): void;
  deleteNote(applicationId: string, noteId: string): void;
  addContact(applicationId: string, contact: Omit<Contact, "id">): void;
  deleteContact(applicationId: string, contactId: string): void;
  addInterview(input: InterviewInput): void;
  updateInterview(id: string, patch: Partial<Interview>): void;
  deleteInterview(id: string): void;
  /** Creates an open follow-up; returns the stored record. */
  addFollowUp(input: Omit<FollowUp, "id" | "done">): FollowUp;
  updateFollowUp(id: string, patch: Partial<FollowUp>): void;
  toggleFollowUp(id: string): void;
  deleteFollowUp(id: string): void;
  updateProfile(patch: Partial<Profile>): void;
  updateSettings(patch: Partial<Settings>): void;
  /** Accepts only version 2 exports. */
  importData(json: string): boolean;
  exportData(): string;
}

const StoreContext = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<StoreData>(() => loadStore(window.localStorage));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* storage full — data still lives in memory */
    }
  }, [data]);

  const patchApplication = useCallback((id: string, patch: Partial<Application>) => {
    setData((d) => ({
      ...d,
      applications: d.applications.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a)),
    }));
  }, []);

  const api = useMemo<StoreApi>(() => {
    const nowIso = () => new Date().toISOString();

    const mapApp = (id: string, fn: (a: Application) => Application) => {
      setData((d) => ({ ...d, applications: d.applications.map((a) => (a.id === id ? fn(a) : a)) }));
    };

    return {
      data,
      addApplication(input) {
        const now = nowIso();
        const submitted = input.status === "submitted";
        const submittedAt = submitted ? (input.submittedAt ?? null) : null;
        const events: TimelineEvent[] = submitted
          ? [{ id: uid("ev"), kind: "submitted", at: submittedAt ?? now, detail: submittedAt ? undefined : "Date not recorded yet" }]
          : [];
        const app: Application = {
          ...input,
          currency: input.currency ?? "EUR",
          submittedAt,
          id: uid("app"),
          notes: [],
          contacts: [],
          events,
          createdAt: now,
          updatedAt: now,
        };
        setData((d) => {
          const followUps = [...d.followUps];
          if (input.nextFollowUp) {
            followUps.push({
              id: uid("fu"),
              applicationId: app.id,
              type: "email",
              dueAt: input.nextFollowUp,
              note: "Follow up on application",
              done: false,
            });
          }
          return { ...d, applications: [app, ...d.applications], followUps };
        });
        return app;
      },
      updateApplication: patchApplication,
      deleteApplication(id) {
        setData((d) => ({
          ...d,
          applications: d.applications.filter((a) => a.id !== id),
          interviews: d.interviews.filter((i) => i.applicationId !== id),
          followUps: d.followUps.filter((f) => f.applicationId !== id),
        }));
      },
      recordSubmission(id, date) {
        mapApp(id, (a) => {
          const now = nowIso();
          const at = date ? new Date(`${date}T12:00:00`).toISOString() : null;
          const hadSubmittedEvent = a.events.some((e) => e.kind === "submitted");
          const events: TimelineEvent[] = hadSubmittedEvent
            ? a.events
            : [...a.events, { id: uid("ev"), kind: "submitted", at: at ?? now, detail: at ? undefined : "Date not recorded yet" }];
          return {
            ...a,
            status: "submitted",
            submissionConfirmed: true,
            submittedAt: at,
            events,
            updatedAt: now,
          };
        });
      },
      setStage(id, stage) {
        mapApp(id, (a) => {
          const now = nowIso();
          const isOffer = stage === "offer";
          const outcome: Outcome | null = isOffer ? "offer" : null;
          const responseReceived = isOffer || stage !== "awaiting_response" ? true : a.responseReceived;
          const events: TimelineEvent[] = [...a.events, { id: uid("ev"), kind: "stage", at: now, detail: stage }];
          return {
            ...a,
            status: "submitted",
            submissionConfirmed: true,
            stage,
            outcome,
            responseReceived,
            events,
            updatedAt: now,
          };
        });
      },
      setOutcome(id, outcome) {
        mapApp(id, (a) => {
          const now = nowIso();
          const stage: Stage = outcome === "offer" ? "offer" : a.stage;
          const responseReceived = outcome === "offer" || outcome === "rejected" ? true : a.responseReceived;
          const events: TimelineEvent[] = [
            ...a.events,
            { id: uid("ev"), kind: "outcome", at: now, detail: outcome ?? undefined },
          ];
          return { ...a, stage, outcome, responseReceived, events, updatedAt: now };
        });
      },
      setResponseReceived(id, value) {
        mapApp(id, (a) => {
          const now = nowIso();
          const events: TimelineEvent[] = [
            ...a.events,
            { id: uid("ev"), kind: "response", at: now, detail: value ? "yes" : "no" },
          ];
          return { ...a, responseReceived: value, events, updatedAt: now };
        });
      },
      addNote(applicationId, body) {
        const note: Note = { id: uid("note"), body, createdAt: nowIso() };
        mapApp(applicationId, (a) => ({ ...a, notes: [note, ...a.notes], updatedAt: nowIso() }));
      },
      deleteNote(applicationId, noteId) {
        mapApp(applicationId, (a) => ({
          ...a,
          notes: a.notes.filter((n) => n.id !== noteId),
          updatedAt: nowIso(),
        }));
      },
      addContact(applicationId, contact) {
        const c: Contact = { ...contact, id: uid("con") };
        mapApp(applicationId, (a) => ({ ...a, contacts: [...a.contacts, c], updatedAt: nowIso() }));
      },
      deleteContact(applicationId, contactId) {
        mapApp(applicationId, (a) => ({
          ...a,
          contacts: a.contacts.filter((c) => c.id !== contactId),
          updatedAt: nowIso(),
        }));
      },
      addInterview(input) {
        const interview: Interview = { ...input, id: uid("int"), outcome: input.outcome ?? "pending" };
        setData((d) => {
          const now = nowIso();
          const applications = d.applications.map((a) => {
            if (a.id !== interview.applicationId) return a;
            // Auto-promote to the interview stage unless already beyond it or concluded.
            if (a.outcome !== null || a.stage === "interview" || a.stage === "offer") return a;
            return {
              ...a,
              status: "submitted" as const,
              submissionConfirmed: true,
              stage: "interview" as const,
              outcome: null,
              responseReceived: true,
              events: [...a.events, { id: uid("ev"), kind: "interview" as const, at: now }],
              updatedAt: now,
            };
          });
          return { ...d, interviews: [...d.interviews, interview], applications };
        });
      },
      updateInterview(id, patch) {
        setData((d) => ({
          ...d,
          interviews: d.interviews.map((i) => (i.id === id ? { ...i, ...patch } : i)),
        }));
      },
      deleteInterview(id) {
        setData((d) => ({ ...d, interviews: d.interviews.filter((i) => i.id !== id) }));
      },
      addFollowUp(input) {
        const fu: FollowUp = { ...input, id: uid("fu"), done: false };
        setData((d) => ({
          ...d,
          followUps: [...d.followUps, fu],
          applications: d.applications.map((a) =>
            a.id === input.applicationId ? { ...a, nextFollowUp: input.dueAt, updatedAt: nowIso() } : a,
          ),
        }));
        return fu;
      },
      updateFollowUp(id, patch) {
        setData((d) => ({
          ...d,
          followUps: d.followUps.map((f) => (f.id === id ? { ...f, ...patch } : f)),
        }));
      },
      toggleFollowUp(id) {
        setData((d) => {
          const fu = d.followUps.find((f) => f.id === id);
          const done = fu ? !fu.done : false;
          const followUps = d.followUps.map((f) => (f.id === id ? { ...f, done } : f));
          const applications =
            fu && done
              ? d.applications.map((a) =>
                  a.id === fu.applicationId && a.nextFollowUp === fu.dueAt
                    ? { ...a, nextFollowUp: undefined, updatedAt: nowIso() }
                    : a,
                )
              : d.applications;
          return { ...d, followUps, applications };
        });
      },
      deleteFollowUp(id) {
        setData((d) => ({ ...d, followUps: d.followUps.filter((f) => f.id !== id) }));
      },
      updateProfile(patch) {
        setData((d) => ({ ...d, profile: { ...d.profile, ...patch } }));
      },
      updateSettings(patch) {
        setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
      },
      importData(json) {
        try {
          const parsed = JSON.parse(json) as unknown;
          if (!isValidStore(parsed)) return false;
          setData(parsed);
          return true;
        } catch {
          return false;
        }
      },
      exportData() {
        return JSON.stringify(data, null, 2);
      },
    };
  }, [data, patchApplication]);

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}

/* ── Shared derived helpers ────────────────────────────── */

export function useApplicationLookups() {
  const { data } = useStore();
  return useMemo(() => {
    const byId = new Map(data.applications.map((a) => [a.id, a]));
    return { byId, app: (id: string) => byId.get(id) };
  }, [data.applications]);
}

export function upcomingInterviews(interviews: Interview[]) {
  const now = Date.now();
  return interviews
    .filter((i) => i.outcome === "pending" && i.at >= new Date(now).toISOString())
    .sort((a, b) => a.at.localeCompare(b.at));
}

export function startOfToday() {
  return startOfDay(new Date());
}

export function inDays(n: number) {
  return addDays(startOfToday(), n);
}
