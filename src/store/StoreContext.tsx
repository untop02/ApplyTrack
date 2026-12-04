import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { addDays, startOfDay } from "date-fns";
import { isValidStore, loadStore, parseWorkspace, STORAGE_KEY, writePreImportBackup } from "@/store/storage";
import { normalizeStore } from "@/store/normalize";
import { syncNextFollowUp } from "@/store/followUpSync";
import {
  removeApplication,
  removeApplications,
  removeFollowUp,
  removeInterview,
  removeNested,
  restoreApplication,
  restoreApplications,
  restoreFollowUp,
  restoreInterview,
  restoreNested,
} from "@/store/removal";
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
  /** Deletes the application with its interviews and follow-ups; returns an undo function. */
  deleteApplication(id: string): Undo;
  /** Bulk delete; one undo restores all of them in place. */
  deleteApplications(ids: string[]): Undo;
  /** Confirm submission, optionally with the real date (null clears it). */
  recordSubmission(id: string, date: string | null): void;
  /** Move to a recruitment stage; promotes tracked → submitted, offer sets the outcome. */
  setStage(id: string, stage: Stage): void;
  /** Conclude the process; null re-opens it. */
  setOutcome(id: string, outcome: Outcome | null): void;
  setResponseReceived(id: string, value: boolean): void;
  addNote(applicationId: string, body: string): void;
  updateNote(applicationId: string, noteId: string, body: string): void;
  deleteNote(applicationId: string, noteId: string): Undo;
  addContact(applicationId: string, contact: Omit<Contact, "id">): void;
  updateContact(applicationId: string, contactId: string, patch: Partial<Omit<Contact, "id">>): void;
  deleteContact(applicationId: string, contactId: string): Undo;
  addInterview(input: InterviewInput): void;
  updateInterview(id: string, patch: Partial<Interview>): void;
  deleteInterview(id: string): Undo;
  /** Creates an open follow-up; returns the stored record. */
  addFollowUp(input: Omit<FollowUp, "id" | "done">): FollowUp;
  updateFollowUp(id: string, patch: Partial<FollowUp>): void;
  toggleFollowUp(id: string): void;
  deleteFollowUp(id: string): Undo;
  updateProfile(patch: Partial<Profile>): void;
  updateSettings(patch: Partial<Settings>): void;
  /**
   * Replaces the whole workspace. The current data is first saved (and
   * verified) as the pre-import backup; returns false — changing nothing —
   * when that backup cannot be secured.
   */
  replaceData(next: StoreData): boolean;
  /** Parses, normalises and replaces the workspace (see replaceData). */
  importData(json: string): boolean;
  exportData(): string;
}

/** Reverts a delete. Safe to call more than once. */
export type Undo = () => void;

const StoreContext = createContext<StoreApi | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<StoreData>(() => loadStore(window.localStorage));

  // Last serialised value this tab wrote or received, so a change that came
  // from another tab is not echoed straight back.
  const lastRaw = useRef<string | null>(null);

  useEffect(() => {
    const raw = JSON.stringify(data);
    if (raw === lastRaw.current) return;
    lastRaw.current = raw;
    try {
      localStorage.setItem(STORAGE_KEY, raw);
    } catch {
      /* storage full — data still lives in memory */
    }
  }, [data]);

  // Keep several open tabs in step: without this, the tab saved last would
  // silently overwrite everything recorded in the other one.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue || e.newValue === lastRaw.current) return;
      try {
        const parsed = JSON.parse(e.newValue) as unknown;
        if (!isValidStore(parsed)) return;
        lastRaw.current = e.newValue;
        setData(normalizeStore(parsed).data);
      } catch {
        /* ignore unreadable payloads from other tabs */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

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
        const { removed } = removeApplication(data, id);
        setData((d) => removeApplication(d, id).data);
        return () => {
          if (removed) setData((d) => restoreApplication(d, removed));
        };
      },
      deleteApplications(ids) {
        const { removed } = removeApplications(data, ids);
        setData((d) => removeApplications(d, ids).data);
        return () => setData((d) => restoreApplications(d, removed));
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
      updateNote(applicationId, noteId, body) {
        mapApp(applicationId, (a) => ({
          ...a,
          notes: a.notes.map((n) => (n.id === noteId ? { ...n, body, editedAt: nowIso() } : n)),
          updatedAt: nowIso(),
        }));
      },
      deleteNote(applicationId, noteId) {
        const { removed } = removeNested(data, "notes", applicationId, noteId);
        setData((d) => removeNested(d, "notes", applicationId, noteId).data);
        return () => {
          if (removed) setData((d) => restoreNested(d, "notes", removed));
        };
      },
      addContact(applicationId, contact) {
        const c: Contact = { ...contact, id: uid("con") };
        mapApp(applicationId, (a) => ({ ...a, contacts: [...a.contacts, c], updatedAt: nowIso() }));
      },
      updateContact(applicationId, contactId, patch) {
        mapApp(applicationId, (a) => ({
          ...a,
          contacts: a.contacts.map((c) => (c.id === contactId ? { ...c, ...patch } : c)),
          updatedAt: nowIso(),
        }));
      },
      deleteContact(applicationId, contactId) {
        const { removed } = removeNested(data, "contacts", applicationId, contactId);
        setData((d) => removeNested(d, "contacts", applicationId, contactId).data);
        return () => {
          if (removed) setData((d) => restoreNested(d, "contacts", removed));
        };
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
        const { removed } = removeInterview(data, id);
        setData((d) => removeInterview(d, id).data);
        return () => {
          if (removed) setData((d) => restoreInterview(d, removed));
        };
      },
      addFollowUp(input) {
        const fu: FollowUp = { ...input, id: uid("fu"), done: false };
        setData((d) => syncNextFollowUp({ ...d, followUps: [...d.followUps, fu] }, [fu.applicationId]));
        return fu;
      },
      updateFollowUp(id, patch) {
        setData((d) => {
          const before = d.followUps.find((f) => f.id === id);
          if (!before) return d;
          const after = { ...before, ...patch };
          const next = { ...d, followUps: d.followUps.map((f) => (f.id === id ? after : f)) };
          return syncNextFollowUp(next, [before.applicationId, after.applicationId]);
        });
      },
      toggleFollowUp(id) {
        setData((d) => {
          const fu = d.followUps.find((f) => f.id === id);
          if (!fu) return d;
          const followUps = d.followUps.map((f) => (f.id === id ? { ...f, done: !f.done } : f));
          return syncNextFollowUp({ ...d, followUps }, [fu.applicationId]);
        });
      },
      deleteFollowUp(id) {
        const { removed } = removeFollowUp(data, id);
        const appIds = removed ? [removed.item.applicationId] : [];
        setData((d) => syncNextFollowUp(removeFollowUp(d, id).data, appIds));
        return () => {
          if (removed) setData((d) => syncNextFollowUp(restoreFollowUp(d, removed), appIds));
        };
      },
      updateProfile(patch) {
        setData((d) => ({ ...d, profile: { ...d.profile, ...patch } }));
      },
      updateSettings(patch) {
        setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
      },
      replaceData(next) {
        if (!writePreImportBackup(window.localStorage, data)) return false;
        setData(next);
        return true;
      },
      importData(json) {
        const result = parseWorkspace(json);
        if (!result.ok) return false;
        if (!writePreImportBackup(window.localStorage, data)) return false;
        setData(result.data);
        return true;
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
