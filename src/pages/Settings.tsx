import { useEffect, useRef, useState } from "react";
import { Download, HardDriveDownload, History, Sparkles, Trash2, Upload } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { ConfirmModal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/Toast";
import { usePageTitle } from "@/hooks/useHooks";
import { CURRENCIES } from "@/lib/constants";
import { backupFilename, downloadJson, isStoragePersistent, requestPersistentStorage } from "@/lib/backup";
import { fmtDateTime, timeAgo } from "@/lib/utils";
import {
  deleteLegacyBackup,
  deletePreImportBackup,
  getLegacyBackup,
  getPreImportBackup,
  parseWorkspace,
  type PreImportBackup,
} from "@/store/storage";
import type { StoreData } from "@/types";

/** Short "17 applications, 2 interviews, 3 follow-ups" summary of a workspace. */
function describeWorkspace(d: StoreData) {
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  return [
    n(d.applications.length, "application", "applications"),
    n(d.interviews.length, "interview", "interviews"),
    n(d.followUps.length, "follow-up", "follow-ups"),
  ].join(", ");
}

import { useStore } from "@/store/StoreContext";

export default function Settings() {
  usePageTitle("Settings");
  const { data, updateProfile, updateSettings, replaceData, exportData } = useStore();
  const { toast } = useToast();

  const [name, setName] = useState(data.profile.name);
  const [email, setEmail] = useState(data.profile.email);
  const [role, setRole] = useState(data.profile.role);
  const [legacy, setLegacy] = useState<string | null>(null);
  const [preImport, setPreImport] = useState<PreImportBackup | null>(null);
  /** A parsed file waiting for the user to confirm the replacement. */
  const [pendingImport, setPendingImport] = useState<{ name: string; data: StoreData; dropped: number } | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(data.profile.name);
    setEmail(data.profile.email);
    setRole(data.profile.role);
  }, [data.profile]);

  // "/settings#data" (command palette, backup reminder) lands on the Data card.
  useEffect(() => {
    if (window.location.hash === "#data") {
      requestAnimationFrame(() => document.getElementById("data")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }, []);

  useEffect(() => {
    setLegacy(getLegacyBackup(window.localStorage));
    setPreImport(getPreImportBackup(window.localStorage));
  }, []);

  const saveProfile = () => {
    // An empty name keeps the current one instead of blanking the greeting.
    updateProfile({ name: name.trim() || data.profile.name, email: email.trim(), role: role.trim() });
    toast({ title: "Profile updated" });
  };

  const exportJson = () => {
    const filename = backupFilename();
    downloadJson(exportData(), filename);
    updateSettings({ lastBackupAt: new Date().toISOString(), backupReminderSnoozedUntil: undefined });
    toast({ title: "Data exported", description: filename });
  };

  // Persistent storage: the browser then won't silently evict the workspace
  // when disk space runs low. null = the browser doesn't support asking.
  const [persistent, setPersistent] = useState<boolean | null>(null);
  useEffect(() => {
    void isStoragePersistent().then(setPersistent);
  }, []);
  const askPersistent = async () => {
    const granted = await requestPersistentStorage();
    setPersistent(granted);
    toast(
      granted
        ? { title: "Storage protected", description: "The browser will keep your data even when disk space is low." }
        : {
            title: "The browser declined",
            description: "Browsers grant this on their own terms (e.g. for bookmarked or installed sites). Regular backups keep you safe either way.",
            variant: "info",
          },
    );
  };

  // Step 1: read and validate the file — nothing changes yet.
  const importJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseWorkspace(String(reader.result));
      if (!result.ok) {
        toast({ title: "Import failed", description: result.error, variant: "error" });
        return;
      }
      setPendingImport({ name: file.name, data: result.data, dropped: result.dropped });
    };
    reader.onerror = () => toast({ title: "Import failed", description: "The file could not be read.", variant: "error" });
    reader.readAsText(file);
  };

  // Step 2: after confirmation, back up the current workspace and replace it.
  const confirmImport = () => {
    if (!pendingImport) return;
    if (!replaceData(pendingImport.data)) {
      toast({
        title: "Import cancelled",
        description: "A backup of your current data could not be saved, so nothing was changed. Export your data first.",
        variant: "error",
      });
      return;
    }
    setPreImport(getPreImportBackup(window.localStorage));
    toast({
      title: "Data imported",
      description:
        pendingImport.dropped > 0
          ? `${describeWorkspace(pendingImport.data)}. ${pendingImport.dropped} unreadable entries were skipped.`
          : describeWorkspace(pendingImport.data),
    });
  };

  const restorePreImport = () => {
    if (!preImport) return;
    if (!replaceData(preImport.data)) {
      toast({ title: "Restore failed", description: "Nothing was changed.", variant: "error" });
      return;
    }
    // replaceData stored the workspace being replaced as the new backup, so a restore can itself be reversed.
    setPreImport(getPreImportBackup(window.localStorage));
    toast({ title: "Backup restored", description: describeWorkspace(preImport.data) });
  };

  const downloadLegacy = () => {
    if (!legacy) return;
    downloadJson(legacy, "applytrack-legacy-backup.json");
  };

  const removeLegacy = () => {
    deleteLegacyBackup(window.localStorage);
    setLegacy(null);
    toast({ title: "Legacy backup removed", variant: "info" });
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-gray-900">Settings</h1>
        <p className="mt-1 text-[13px] text-gray-500">Your personal workspace — everything stays on this device</p>
      </div>

      {/* Profile */}
      <Card>
        <CardHeader title="Profile" description="How ApplyTrack greets you" />
        <CardContent className="pt-5">
          <div className="flex items-center gap-4">
            <Avatar name={name.trim() || data.profile.name} size="xl" />
            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Name">
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label="Email" hint="Optional">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="—" />
              </Field>
              <Field label="Target role" hint="Optional">
                <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="—" />
              </Field>
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <Button
              size="sm"
              onClick={saveProfile}
              disabled={
                (name.trim() || data.profile.name) === data.profile.name &&
                email.trim() === data.profile.email &&
                role.trim() === data.profile.role
              }
            >
              Save changes
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preferences */}
      <Card>
        <CardHeader title="Preferences" description="Tune the workspace to your taste" />
        <CardContent className="space-y-5 pt-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Currency" hint="Used for salary display">
              <Select
                value={data.profile.currency}
                onChange={(v) => updateProfile({ currency: v })}
                options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              />
            </Field>
            <Field label="Default applications view">
              <Select
                value={data.settings.defaultView}
                onChange={(v) => updateSettings({ defaultView: v as "table" | "kanban" })}
                options={[
                  { value: "table", label: "Table" },
                  { value: "kanban", label: "Kanban" },
                ]}
              />
            </Field>
            <Field label="Appearance">
              <Select
                ariaLabel="Appearance"
                value={data.settings.theme ?? "light"}
                onChange={(v) => updateSettings({ theme: v as "light" | "dark" | "system" })}
                options={[
                  { value: "light", label: "Light" },
                  { value: "dark", label: "Dark" },
                  { value: "system", label: "Follow system" },
                ]}
              />
            </Field>
            <Field label="Weekly goal" hint="Applications per week, shown on the dashboard">
              <Input
                type="number"
                min={0}
                max={50}
                value={data.settings.weeklyGoal ?? ""}
                placeholder="No goal"
                onChange={(e) => {
                  const n = Math.round(Number(e.target.value));
                  updateSettings({ weeklyGoal: e.target.value === "" || !Number.isFinite(n) ? undefined : Math.min(50, Math.max(0, n)) });
                }}
              />
            </Field>
            <Field label="Motion" hint="Animations intensity">
              <Select
                value={data.settings.reduceMotion}
                onChange={(v) => updateSettings({ reduceMotion: v as "system" | "reduced" | "full" })}
                options={[
                  { value: "system", label: "Follow system" },
                  { value: "reduced", label: "Reduced" },
                  { value: "full", label: "Full" },
                ]}
              />
            </Field>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-gray-200/80 bg-gray-50/60 px-4 py-3.5">
            <div>
              <p className="text-[13.5px] font-medium text-gray-800">Minimize motion</p>
              <p className="mt-0.5 text-xs text-gray-500">Reduce animations for comfort and accessibility</p>
            </div>
            <Toggle
              checked={data.settings.reduceMotion === "reduced"}
              onChange={(checked) => updateSettings({ reduceMotion: checked ? "reduced" : "system" })}
              label="Minimize motion"
            />
          </div>
        </CardContent>
      </Card>

      {/* Data */}
      <Card id="data" className="scroll-mt-20">
        <CardHeader title="Data" description="Everything is stored locally in your browser" />
        <CardContent className="pt-5">
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-gray-200/80 bg-gray-50/60 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Last backup</p>
              <p className={`mt-1 text-[13.5px] font-medium ${data.settings.lastBackupAt ? "text-gray-800" : "text-amber-700"}`}>
                {data.settings.lastBackupAt
                  ? `${fmtDateTime(data.settings.lastBackupAt)} · ${timeAgo(data.settings.lastBackupAt)}`
                  : "Never — export a JSON backup below"}
              </p>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200/80 bg-gray-50/60 px-4 py-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Browser storage</p>
                <p className={`mt-1 text-[13.5px] font-medium ${persistent ? "text-emerald-700" : "text-gray-800"}`}>
                  {persistent === null ? "Status unavailable" : persistent ? "Protected from cleanup" : "May be cleared when disk is low"}
                </p>
              </div>
              {persistent === false && (
                <Button variant="secondary" size="sm" onClick={askPersistent}>
                  Protect
                </Button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" size="sm" onClick={exportJson}>
              <Download className="size-4" />
              Export JSON
            </Button>
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" />
              Import JSON
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) importJson(file);
                e.target.value = "";
              }}
            />
          </div>

          {preImport && (
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-gray-200/80 bg-gray-50/60 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-gray-800">Backup from before the last import</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-gray-500">
                  Saved {fmtDateTime(preImport.savedAt)} · {describeWorkspace(preImport.data)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button variant="secondary" size="sm" onClick={() => setRestoreOpen(true)}>
                  <History className="size-4" />
                  Restore
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    downloadJson(JSON.stringify(preImport.data, null, 2), `applytrack-backup-${preImport.savedAt.slice(0, 10)}.json`)
                  }
                  aria-label="Download backup"
                >
                  <HardDriveDownload className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    deletePreImportBackup(window.localStorage);
                    setPreImport(null);
                    toast({ title: "Backup removed", variant: "info" });
                  }}
                  aria-label="Remove backup"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          )}

          {legacy && (
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-200/80 bg-amber-50/60 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-amber-800">Legacy data backup available</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-amber-700/90">
                  A copy of the previous workspace contents was kept when the data format was upgraded. Download it if
                  you need anything from it, then remove it.
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button variant="secondary" size="sm" onClick={downloadLegacy}>
                  <HardDriveDownload className="size-4" />
                  Download
                </Button>
                <Button variant="ghost" size="sm" className="text-amber-700 hover:bg-amber-100" onClick={removeLegacy}>
                  <Trash2 className="size-4" />
                  Remove
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmModal
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        onConfirm={confirmImport}
        danger={false}
        confirmLabel="Replace workspace"
        title="Replace your workspace?"
        description={
          pendingImport
            ? `“${pendingImport.name}” contains ${describeWorkspace(pendingImport.data)}. It will replace your current ${describeWorkspace(data)}.`
            : ""
        }
        note="Your current data is backed up first and can be restored from this page."
      />
      <ConfirmModal
        open={restoreOpen}
        onClose={() => setRestoreOpen(false)}
        onConfirm={restorePreImport}
        danger={false}
        confirmLabel="Restore backup"
        title="Restore the backup?"
        description={
          preImport
            ? `Your workspace (${describeWorkspace(data)}) will be replaced with the backup from ${fmtDateTime(preImport.savedAt)} (${describeWorkspace(preImport.data)}).`
            : ""
        }
        note="The data you have now becomes the new backup, so this can be reversed."
      />

      {/* About */}
      <Card className="bg-navy-950 text-white">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cobalt-600/20 text-cobalt-300">
            <Sparkles className="size-5" />
          </span>
          <div className="flex-1">
            <p className="text-[15px] font-semibold tracking-tight">ApplyTrack — Personal Edition</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-navy-300">
              {[data.profile.name, data.profile.role, "Europe/Helsinki", data.profile.currency].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-navy-300">
              A private, local-first job-search CRM. Your data never leaves this browser.
            </p>
          </div>
          <p className="text-xs text-navy-400">Built with React, Tailwind CSS & Motion</p>
        </CardContent>
      </Card>
    </div>
  );
}
