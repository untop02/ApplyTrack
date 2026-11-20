import { useEffect, useRef, useState } from "react";
import { Download, HardDriveDownload, Sparkles, Trash2, Upload } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Toggle } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/Toast";
import { usePageTitle } from "@/hooks/useHooks";
import { CURRENCIES } from "@/lib/constants";
import { deleteLegacyBackup, getLegacyBackup } from "@/store/storage";
import { useStore } from "@/store/StoreContext";

export default function Settings() {
  usePageTitle("Settings");
  const { data, updateProfile, updateSettings, importData, exportData } = useStore();
  const { toast } = useToast();

  const [name, setName] = useState(data.profile.name);
  const [email, setEmail] = useState(data.profile.email);
  const [role, setRole] = useState(data.profile.role);
  const [legacy, setLegacy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(data.profile.name);
    setEmail(data.profile.email);
    setRole(data.profile.role);
  }, [data.profile]);

  useEffect(() => {
    setLegacy(getLegacyBackup(window.localStorage));
  }, []);

  const saveProfile = () => {
    updateProfile({ name: name.trim() || "Unto Pulkkinen", email: email.trim(), role: role.trim() });
    toast({ title: "Profile updated" });
  };

  const exportJson = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "applytrack-data.json";
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Data exported", description: "applytrack-data.json" });
  };

  const importJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importData(String(reader.result));
      toast({
        title: ok ? "Data imported" : "Import failed",
        description: ok ? "Your workspace has been restored." : "The file doesn't look like an ApplyTrack export.",
        variant: ok ? "success" : "error",
      });
    };
    reader.readAsText(file);
  };

  const downloadLegacy = () => {
    if (!legacy) return;
    const blob = new Blob([legacy], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "applytrack-legacy-backup.json";
    a.click();
    URL.revokeObjectURL(url);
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
            <Avatar name={name || "Unto Pulkkinen"} size="xl" />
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
            <Button size="sm" onClick={saveProfile}>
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
      <Card>
        <CardHeader title="Data" description="Everything is stored locally in your browser" />
        <CardContent className="pt-5">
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

      {/* About */}
      <Card className="bg-navy-950 text-white">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cobalt-600/20 text-cobalt-300">
            <Sparkles className="size-5" />
          </span>
          <div className="flex-1">
            <p className="text-[15px] font-semibold tracking-tight">ApplyTrack — Personal Edition</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-navy-300">
              Unto Pulkkinen · Helsinki, Finland · Europe/Helsinki · EUR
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
