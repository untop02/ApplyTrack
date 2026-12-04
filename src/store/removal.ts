import type { Application, Contact, FollowUp, Interview, Note, StoreData } from "@/types";

/**
 * Pure remove/restore pairs behind the "Undo" action on every delete.
 *
 * A removal captures exactly what it took out, including each record's
 * original position, so a restore puts it back where it was. Restores are
 * applied on top of whatever the workspace looks like *now* (later edits
 * are kept) and are idempotent: a record whose id already exists again is
 * never duplicated.
 */

const insertAt = <T,>(list: T[], index: number, item: T): T[] => {
  const next = list.slice();
  next.splice(Math.min(Math.max(index, 0), next.length), 0, item);
  return next;
};

/* ── Applications (with their interviews and follow-ups) ── */

export interface RemovedApplication {
  app: Application;
  index: number;
  interviews: Interview[];
  followUps: FollowUp[];
}

export function removeApplication(data: StoreData, id: string): { data: StoreData; removed: RemovedApplication | null } {
  const index = data.applications.findIndex((a) => a.id === id);
  if (index === -1) return { data, removed: null };
  return {
    data: {
      ...data,
      applications: data.applications.filter((a) => a.id !== id),
      interviews: data.interviews.filter((i) => i.applicationId !== id),
      followUps: data.followUps.filter((f) => f.applicationId !== id),
    },
    removed: {
      app: data.applications[index]!,
      index,
      interviews: data.interviews.filter((i) => i.applicationId === id),
      followUps: data.followUps.filter((f) => f.applicationId === id),
    },
  };
}

export function restoreApplication(data: StoreData, removed: RemovedApplication): StoreData {
  if (data.applications.some((a) => a.id === removed.app.id)) return data;
  const interviewIds = new Set(data.interviews.map((i) => i.id));
  const followUpIds = new Set(data.followUps.map((f) => f.id));
  return {
    ...data,
    applications: insertAt(data.applications, removed.index, removed.app),
    interviews: [...data.interviews, ...removed.interviews.filter((i) => !interviewIds.has(i.id))],
    followUps: [...data.followUps, ...removed.followUps.filter((f) => !followUpIds.has(f.id))],
  };
}

/** Removes several applications; restore with restoreApplications (same list). */
export function removeApplications(data: StoreData, ids: string[]): { data: StoreData; removed: RemovedApplication[] } {
  const removed: RemovedApplication[] = [];
  let next = data;
  for (const id of ids) {
    const result = removeApplication(next, id);
    next = result.data;
    if (result.removed) removed.push(result.removed);
  }
  return { data: next, removed };
}

/** Restores in reverse removal order, so every record lands at its original index. */
export function restoreApplications(data: StoreData, removed: RemovedApplication[]): StoreData {
  return removed.reduceRight((d, r) => restoreApplication(d, r), data);
}

/* ── Top-level interviews and follow-ups ─────────────────── */

export interface Removed<T> {
  item: T;
  index: number;
}

function removeFrom<T extends { id: string }>(list: T[], id: string): { list: T[]; removed: Removed<T> | null } {
  const index = list.findIndex((x) => x.id === id);
  if (index === -1) return { list, removed: null };
  return { list: list.filter((x) => x.id !== id), removed: { item: list[index]!, index } };
}

function restoreInto<T extends { id: string }>(list: T[], removed: Removed<T>): T[] {
  return list.some((x) => x.id === removed.item.id) ? list : insertAt(list, removed.index, removed.item);
}

export function removeInterview(data: StoreData, id: string) {
  const { list, removed } = removeFrom(data.interviews, id);
  return { data: removed ? { ...data, interviews: list } : data, removed };
}

export function restoreInterview(data: StoreData, removed: Removed<Interview>): StoreData {
  // An interview belongs to an application; if that is gone, there is nothing to restore into.
  if (!data.applications.some((a) => a.id === removed.item.applicationId)) return data;
  return { ...data, interviews: restoreInto(data.interviews, removed) };
}

export function removeFollowUp(data: StoreData, id: string) {
  const { list, removed } = removeFrom(data.followUps, id);
  return { data: removed ? { ...data, followUps: list } : data, removed };
}

export function restoreFollowUp(data: StoreData, removed: Removed<FollowUp>): StoreData {
  if (!data.applications.some((a) => a.id === removed.item.applicationId)) return data;
  return { ...data, followUps: restoreInto(data.followUps, removed) };
}

/* ── Notes and contacts nested in an application ─────────── */

type NestedKey = "notes" | "contacts";
type NestedItem<K extends NestedKey> = K extends "notes" ? Note : Contact;

export interface RemovedNested<K extends NestedKey> extends Removed<NestedItem<K>> {
  applicationId: string;
}

export function removeNested<K extends NestedKey>(
  data: StoreData,
  key: K,
  applicationId: string,
  itemId: string,
  nowIso = new Date().toISOString(),
): { data: StoreData; removed: RemovedNested<K> | null } {
  const app = data.applications.find((a) => a.id === applicationId);
  if (!app) return { data, removed: null };
  const { list, removed } = removeFrom(app[key] as Array<NestedItem<K>>, itemId);
  if (!removed) return { data, removed: null };
  return {
    data: {
      ...data,
      applications: data.applications.map((a) => (a.id === applicationId ? { ...a, [key]: list, updatedAt: nowIso } : a)),
    },
    removed: { ...removed, applicationId },
  };
}

export function restoreNested<K extends NestedKey>(data: StoreData, key: K, removed: RemovedNested<K>): StoreData {
  return {
    ...data,
    applications: data.applications.map((a) =>
      a.id === removed.applicationId
        ? { ...a, [key]: restoreInto(a[key] as Array<NestedItem<K>>, removed as Removed<NestedItem<K>>) }
        : a,
    ),
  };
}
