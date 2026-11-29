import { createInitialData } from "@/data/initial";
import { migrateWithBackup } from "@/store/migrations";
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
        return migrateWithBackup(storage, parsed);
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
  return createInitialData();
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
