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
 * Marker written once the status repair has been considered for this
 * browser. Without it the repair ran on every load, so an application the
 * user deliberately saved as "Tracked" (not sent yet) silently turned into
 * "Awaiting response" after the next reload.
 */
export const STATUS_FIX_DONE_KEY = "applytrack.migrations.status-fix";
/** Marker for the one-time repair of records the repeated run flipped. */
export const TRACKED_REPAIR_DONE_KEY = "applytrack.migrations.tracked-repair";

function mark(storage: BackupStorage, key: string) {
  try {
    storage.setItem(key, new Date().toISOString());
  } catch {
    /* storage full — the repair is idempotent for legacy data anyway */
  }
}

/**
 * Secures a complete backup of the current data, then migrates — once.
 *
 * Data-integrity rules:
 *  - runs at most once per browser: after the first load (or once a backup
 *    from an earlier version exists) it never touches data again,
 *  - nothing to migrate → only the marker is written,
 *  - the backup is written and read back for verification before any
 *    change is made; if that fails (e.g. quota), the data is returned
 *    unchanged — the migration never runs without a secured backup,
 *  - the first successful backup is never overwritten.
 */
export function migrateWithBackup(storage: BackupStorage, data: StoreData): StoreData {
  if (storage.getItem(STATUS_FIX_DONE_KEY) !== null) return data;
  if (storage.getItem(PRE_STATUS_FIX_BACKUP_KEY) !== null || !needsStatusMigration(data)) {
    mark(storage, STATUS_FIX_DONE_KEY);
    return data;
  }
  const raw = JSON.stringify(data);
  try {
    storage.setItem(PRE_STATUS_FIX_BACKUP_KEY, raw);
  } catch {
    return data; // backup failed — do not touch the live data
  }
  if (storage.getItem(PRE_STATUS_FIX_BACKUP_KEY) !== raw) {
    return data; // backup could not be verified — do not touch the live data
  }
  mark(storage, STATUS_FIX_DONE_KEY);
  return migrateTrackedToAwaitingResponse(data);
}

/**
 * True for a record the repeated status repair flipped from "Tracked": it
 * claims to be submitted but nothing was ever recorded that would submit it
 * — every real submission path (adding as submitted, recording a date,
 * moving a stage, an interview, an outcome or a response) leaves an event.
 */
export function looksWronglySubmitted(app: Application): boolean {
  return (
    app.status === "submitted" &&
    app.submittedAt === null &&
    app.stage === "awaiting_response" &&
    app.outcome === null &&
    !app.responseReceived &&
    !app.events.some((e) => e.kind !== "note")
  );
}

/**
 * One-time repair: applications created as "Tracked" after the original
 * migration (so absent from its backup) and flipped by the repeated run go
 * back to "Tracked". Records present in the backup were migrated on purpose
 * and are left alone; without a backup the migration never ran.
 */
export function repairWronglyMigrated(storage: BackupStorage, data: StoreData): StoreData {
  if (storage.getItem(TRACKED_REPAIR_DONE_KEY) !== null) return data;
  const backupRaw = storage.getItem(PRE_STATUS_FIX_BACKUP_KEY);
  if (backupRaw === null) {
    mark(storage, TRACKED_REPAIR_DONE_KEY);
    return data;
  }
  let original: Set<string>;
  try {
    const parsed = JSON.parse(backupRaw) as Partial<StoreData>;
    original = new Set((parsed.applications ?? []).map((a) => a.id));
  } catch {
    return data; // unreadable backup — leave everything as it is
  }
  let changed = false;
  const applications = data.applications.map((app) => {
    if (original.has(app.id) || !looksWronglySubmitted(app)) return app;
    changed = true;
    return { ...app, status: "tracked" as const, submissionConfirmed: false };
  });
  mark(storage, TRACKED_REPAIR_DONE_KEY);
  return changed ? { ...data, applications } : data;
}
