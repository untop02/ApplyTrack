import type { Application, StoreData } from "@/types";

/**
 * One-time status repair: applications displayed as "Tracked" are re-marked
 * as "Awaiting response".
 *
 * The stored status is not the UI label: "Awaiting response" is represented
 * by `status: "submitted"` combined with the `awaiting_response` stage (see
 * `statusLabel` in lib/constants and the seed data in data/initial).
 */

/** Backup key holding the complete pre-migration payload. */
export const PRE_STATUS_FIX_BACKUP_KEY = "applytrack.backup.pre-status-fix";

/** The exact stored state the UI renders as "Awaiting response". */
export function toAwaitingResponseState(app: Application): Application {
  return {
    ...app,
    status: "submitted",
    submissionConfirmed: true,
    stage: "awaiting_response",
  };
}

/** True when an application is displayed as "Tracked": not submitted, no outcome. */
export function isDisplayedAsTracked(app: Application): boolean {
  return !app.outcome && app.status !== "submitted";
}

export function needsStatusMigration(data: StoreData): boolean {
  return data.applications.some(isDisplayedAsTracked);
}

/**
 * Re-marks every "Tracked" application as "Awaiting response".
 *
 * Records are updated in place: ids, imported details, notes, contacts,
 * events and every other field are preserved, no record is added, removed
 * or duplicated. Idempotent — already-correct records are returned
 * untouched, so running it again changes nothing.
 */
export function migrateTrackedToAwaitingResponse(data: StoreData): StoreData {
  let changed = false;
  const applications = data.applications.map((app) => {
    if (!isDisplayedAsTracked(app)) return app;
    changed = true;
    return toAwaitingResponseState(app);
  });
  return changed ? { ...data, applications } : data;
}

interface BackupStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Secures a complete backup of the current data, then migrates.
 *
 * Data-integrity rules:
 *  - nothing to migrate → no writes at all,
 *  - the backup is written and read back for verification before any
 *    change is made; if that fails (e.g. quota), the data is returned
 *    unchanged — the migration never runs without a secured backup,
 *  - the first successful backup is never overwritten.
 */
export function migrateWithBackup(storage: BackupStorage, data: StoreData): StoreData {
  if (!needsStatusMigration(data)) return data;
  if (storage.getItem(PRE_STATUS_FIX_BACKUP_KEY) === null) {
    const raw = JSON.stringify(data);
    try {
      storage.setItem(PRE_STATUS_FIX_BACKUP_KEY, raw);
    } catch {
      return data; // backup failed — do not touch the live data
    }
    if (storage.getItem(PRE_STATUS_FIX_BACKUP_KEY) !== raw) {
      return data; // backup could not be verified — do not touch the live data
    }
  }
  return migrateTrackedToAwaitingResponse(data);
}
