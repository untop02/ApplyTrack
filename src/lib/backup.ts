import { addDays, differenceInCalendarDays, parseISO } from "date-fns";
import type { Settings } from "@/types";

/**
 * Everything lives in this browser's storage only, so a cleared browser or a
 * lost laptop means lost data unless a backup was exported. The reminder is
 * deliberately gentle: it only appears once there is something worth
 * protecting, and "later" silences it for a week.
 */

export const BACKUP_INTERVAL_DAYS = 14;
export const BACKUP_SNOOZE_DAYS = 7;

export type BackupReminder = { due: false } | { due: true; lastBackupDays: number | null };

export function backupReminder(
  settings: Pick<Settings, "lastBackupAt" | "backupReminderSnoozedUntil">,
  applicationCount: number,
  now = new Date(),
): BackupReminder {
  if (applicationCount === 0) return { due: false };
  if (settings.backupReminderSnoozedUntil && parseISO(settings.backupReminderSnoozedUntil) > now) return { due: false };
  if (!settings.lastBackupAt) return { due: true, lastBackupDays: null };
  const days = differenceInCalendarDays(now, parseISO(settings.lastBackupAt));
  return days >= BACKUP_INTERVAL_DAYS ? { due: true, lastBackupDays: days } : { due: false };
}

export function snoozeUntil(now = new Date()): string {
  return addDays(now, BACKUP_SNOOZE_DAYS).toISOString();
}

export function backupFilename(now = new Date()): string {
  return `applytrack-data-${now.toISOString().slice(0, 10)}.json`;
}

/** Ask the browser not to evict this site's storage under disk pressure. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export async function isStoragePersistent(): Promise<boolean | null> {
  try {
    const persisted = await navigator.storage?.persisted?.();
    return persisted ?? null;
  } catch {
    return null;
  }
}

export function downloadJson(json: string, filename: string) {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
