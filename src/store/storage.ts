import { createInitialData } from "@/data/initial";
import { migrateWithBackup, repairWronglyMigrated } from "@/store/migrations";
import { reconcileFollowUps } from "@/store/followUpSync";
import { uid } from "@/lib/utils";
import { normalizeStore } from "@/store/normalize";
import type { StoreData } from "@/types";

export const STORAGE_KEY = "applytrack.v2";
export const LEGACY_KEY = "applytrack.v1";
export const LEGACY_BACKUP_KEY = "applytrack.backup.v1";
export const CORRUPT_BACKUP_KEY = "applytrack.backup.corrupt";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function isValidStore(parsed: unknown): parsed is StoreData {
  if (!parsed || typeof parsed !== "object") return false;
  const d = parsed as StoreData;
  return (
    d.version === 2 &&
    typeof d.profile === "object" &&
    d.profile !== null &&
    Array.isArray(d.applications) &&
    Array.isArray(d.interviews) &&
    Array.isArray(d.followUps)
  );
}

/**
 * Load the store from storage. Valid v2 data is migrated (idempotently,
 * after securing a backup) before being returned; anything
 * else (legacy v1 demo data, corrupt JSON, empty storage) is backed up and
 * replaced with the real initial dataset.
 */
export function loadStore(storage: StorageLike): StoreData {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw) {
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(raw);
      } catch {
        /* corrupt JSON — handled below */
      }
      if (isValidStore(parsed)) {
        // One-time status repair (idempotent, backed up first): legacy
        // "Tracked" records become "Awaiting response" on load.
        const migrated = repairWronglyMigrated(storage, migrateWithBackup(storage, parsed));
        return reconcileFollowUps(migrated, () => uid("fu"));
      }
      // Corrupt v2 payload — keep a copy before replacing it.
      try {
        storage.setItem(CORRUPT_BACKUP_KEY, raw);
      } catch {
        /* storage full — proceed without backup */
      }
      storage.removeItem(STORAGE_KEY);
    } else {
      const legacy = storage.getItem(LEGACY_KEY);
      if (legacy) {
        try {
          storage.setItem(LEGACY_BACKUP_KEY, legacy);
        } catch {
          /* storage full — proceed without backup */
        }
        storage.removeItem(LEGACY_KEY);
      }
    }
  } catch {
    /* unreadable storage — fall through to fresh data */
  }
  // Fresh data has nothing to migrate; running it records that, so the
  // one-time repairs can never touch applications created from now on.
  return repairWronglyMigrated(storage, migrateWithBackup(storage, createInitialData()));
}

/** Raw JSON of the pre-migration (legacy or corrupt) data, if kept. */
export function getLegacyBackup(storage: StorageLike): string | null {
  return (
    storage.getItem(LEGACY_BACKUP_KEY) ??
    storage.getItem(CORRUPT_BACKUP_KEY) ??
    null
  );
}

export function deleteLegacyBackup(storage: StorageLike): void {
  storage.removeItem(LEGACY_BACKUP_KEY);
  storage.removeItem(CORRUPT_BACKUP_KEY);
}

/* ── Workspace import (Settings) ───────────────────────── */

/** Copy of the workspace taken right before a full import replaced it. */
export const PRE_IMPORT_BACKUP_KEY = "applytrack.backup.pre-import";

export type ParseWorkspaceResult =
  | { ok: true; data: StoreData; dropped: number }
  | { ok: false; error: string };

/** Parses and normalises an ApplyTrack export without touching any state. */
export function parseWorkspace(json: string): ParseWorkspaceResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: "The file is not valid JSON." };
  }
  if (!isValidStore(parsed)) {
    return { ok: false, error: "The file doesn't look like an ApplyTrack workspace export." };
  }
  const { data, dropped } = normalizeStore(parsed);
  return { ok: true, data: reconcileFollowUps(data, () => uid("fu")), dropped };
}

/**
 * Saves the current workspace under the pre-import key and verifies it.
 * Returns false when the backup could not be secured.
 */
export function writePreImportBackup(storage: StorageLike, data: StoreData): boolean {
  const raw = JSON.stringify({ savedAt: new Date().toISOString(), data });
  try {
    storage.setItem(PRE_IMPORT_BACKUP_KEY, raw);
  } catch {
    return false;
  }
  return storage.getItem(PRE_IMPORT_BACKUP_KEY) === raw;
}

export interface PreImportBackup {
  savedAt: string;
  data: StoreData;
}

export function getPreImportBackup(storage: StorageLike): PreImportBackup | null {
  try {
    const raw = storage.getItem(PRE_IMPORT_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PreImportBackup>;
    if (typeof parsed.savedAt !== "string" || !isValidStore(parsed.data)) return null;
    return { savedAt: parsed.savedAt, data: normalizeStore(parsed.data).data };
  } catch {
    return null;
  }
}

export function deletePreImportBackup(storage: StorageLike): void {
  storage.removeItem(PRE_IMPORT_BACKUP_KEY);
}
