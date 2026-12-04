import { describe, expect, it } from "vitest";
import { backupFilename, backupReminder, snoozeUntil } from "@/lib/backup";

const now = new Date("2026-12-04T12:00:00.000Z");

describe("backupReminder", () => {
  it("stays quiet with no applications", () => {
    expect(backupReminder({}, 0, now)).toEqual({ due: false });
  });
  it("is due when never backed up", () => {
    expect(backupReminder({}, 3, now)).toEqual({ due: true, lastBackupDays: null });
  });
  it("is due after 14 days, not before", () => {
    expect(backupReminder({ lastBackupAt: "2026-11-25T12:00:00.000Z" }, 3, now)).toEqual({ due: false });
    expect(backupReminder({ lastBackupAt: "2026-11-20T12:00:00.000Z" }, 3, now)).toEqual({ due: true, lastBackupDays: 14 });
  });
  it("respects a snooze until it expires", () => {
    expect(backupReminder({ backupReminderSnoozedUntil: snoozeUntil(now) }, 3, now)).toEqual({ due: false });
    expect(backupReminder({ backupReminderSnoozedUntil: "2026-12-01T00:00:00.000Z" }, 3, now).due).toBe(true);
  });
  it("names backups by date", () => {
    expect(backupFilename(now)).toBe("applytrack-data-2026-12-04.json");
  });
});
