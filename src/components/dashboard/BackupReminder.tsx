import { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { HardDriveDownload, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { backupFilename, backupReminder, downloadJson, snoozeUntil } from "@/lib/backup";
import { useStore } from "@/store/StoreContext";

/** Dashboard nudge to export a backup when none was made recently. */
export function BackupReminder() {
  const { data, exportData, updateSettings } = useStore();
  const { toast } = useToast();
  const reminder = useMemo(
    () => backupReminder(data.settings, data.applications.length),
    [data.settings, data.applications.length],
  );

  const backUp = () => {
    const filename = backupFilename();
    downloadJson(exportData(), filename);
    updateSettings({ lastBackupAt: new Date().toISOString(), backupReminderSnoozedUntil: undefined });
    toast({ title: "Backup downloaded", description: `${filename} — keep it somewhere safe` });
  };

  return (
    <AnimatePresence initial={false}>
      {reminder.due && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.22 }}
          className="overflow-hidden"
        >
          <div className="flex flex-col gap-3 rounded-2xl border border-cobalt-200/70 bg-cobalt-50/60 p-4 sm:flex-row sm:items-center">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cobalt-100 text-cobalt-700">
              <ShieldCheck className="size-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-gray-900">
                {reminder.lastBackupDays === null
                  ? "Your job search isn't backed up yet"
                  : `Last backup was ${reminder.lastBackupDays} days ago`}
              </p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-gray-600">
                Everything is stored only in this browser. A backup file protects it if browser data is cleared.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" onClick={backUp}>
                <HardDriveDownload className="size-4" />
                Back up now
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => updateSettings({ backupReminderSnoozedUntil: snoozeUntil() })}
              >
                Later
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
