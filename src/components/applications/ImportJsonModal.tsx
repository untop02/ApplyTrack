import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CircleAlert, CircleCheck, ExternalLink, FileJson, TriangleAlert, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { Toggle } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/Toast";
import { buildApplicationInput, planImport } from "@/lib/jobImport";
import type { ImportItemStatus, ImportPlan, ImportPlanItem } from "@/lib/jobImport";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

const STATUS_META: Record<ImportItemStatus, { label: string; badge: string; card: string; icon: ReactNode }> = {
  valid: {
    label: "Ready",
    badge: "bg-emerald-50 text-emerald-700",
    card: "border-gray-200/80",
    icon: <CircleCheck className="size-3" />,
  },
  invalid: {
    label: "Errors",
    badge: "bg-red-50 text-red-600",
    card: "border-red-200 bg-red-50/40",
    icon: <CircleAlert className="size-3" />,
  },
  duplicate: {
    label: "Already imported",
    badge: "bg-amber-50 text-amber-700",
    card: "border-amber-200 bg-amber-50/30",
    icon: <TriangleAlert className="size-3" />,
  },
  possible_duplicate: {
    label: "Possible duplicate",
    badge: "bg-amber-50 text-amber-700",
    card: "border-amber-200 bg-amber-50/30",
    icon: <TriangleAlert className="size-3" />,
  },
};

export function ImportJsonModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, addApplication } = useStore();
  const { toast } = useToast();
  const [raw, setRaw] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());

  const plan = useMemo<ImportPlan | null>(
    () => (open && raw.trim() ? planImport(raw, data.applications) : null),
    [open, raw, data.applications],
  );

  // Default selection: every valid job. Possible duplicates stay off until
  // the user reviews them; exact duplicates can never be selected.
  useEffect(() => {
    if (!plan) {
      setSelected(new Set());
      return;
    }
    setSelected(new Set(plan.items.filter((item) => item.status === "valid").map((item) => item.index)));
  }, [plan]);

  const importable = plan ? plan.items.filter((item) => item.job && selected.has(item.index)) : [];

  const toggle = (index: number, next: boolean) => {
    setSelected((prev) => {
      const nextSet = new Set(prev);
      if (next) nextSet.add(index);
      else nextSet.delete(index);
      return nextSet;
    });
  };

  const runImport = () => {
    if (!plan || importable.length === 0) return;
    let lastCompany = "";
    let lastPosition = "";
    let imported = 0;
    for (const item of importable) {
      if (!item.job) continue;
      const app = addApplication(buildApplicationInput(item.job));
      lastCompany = app.company;
      lastPosition = app.position;
      imported += 1;
    }
    const duplicates = plan.items.filter((item) => item.status === "duplicate").length;
    const skippedPossible = plan.items.filter((item) => item.status === "possible_duplicate" && !selected.has(item.index)).length;
    const invalid = plan.items.filter((item) => item.status === "invalid").length;
    const extras = [
      duplicates ? `${duplicates} duplicate${duplicates === 1 ? "" : "s"} skipped` : null,
      skippedPossible ? `${skippedPossible} possible duplicate${skippedPossible === 1 ? "" : "s"} left unimported` : null,
      invalid ? `${invalid} invalid item${invalid === 1 ? "" : "s"} not imported` : null,
    ]
      .filter(Boolean)
      .join(" · ");
    toast({
      title: imported === 1 ? "Application imported" : `Imported ${imported} applications`,
      description:
        imported === 1
          ? `${lastCompany} — ${lastPosition}${extras ? ` · ${extras}` : ""}`
          : extras || undefined,
    });
    setRaw("");
    onClose();
  };

  const counts = plan?.ok
    ? {
        valid: plan.items.filter((item) => item.status === "valid").length,
        invalid: plan.items.filter((item) => item.status === "invalid").length,
        duplicate: plan.items.filter((item) => item.status === "duplicate").length,
        possible: plan.items.filter((item) => item.status === "possible_duplicate").length,
      }
    : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import JSON"
      description="Paste job JSON from your analysis tool and review the extracted information before anything is added."
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={runImport} disabled={importable.length === 0}>
            <FileJson className="size-4" />
            {importable.length === 1 ? "Import application" : `Import ${importable.length} applications`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="relative">
          <Textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            spellCheck={false}
            aria-label="Job JSON"
            placeholder={'{\n  "company": "Company name",\n  "position": "Job title",\n  "location": "Helsinki"\n}'}
            className="min-h-44 font-mono text-[12.5px] leading-relaxed"
          />
          {raw && (
            <button
              type="button"
              onClick={() => setRaw("")}
              aria-label="Clear pasted JSON"
              className="absolute right-2 top-2 grid size-7 place-items-center rounded-lg bg-surface/80 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <p className="text-xs text-gray-400">
          Accepts one job object, an array of jobs, or JSON wrapped in Markdown code fences. Imported applications
          start as Awaiting response — no submission date is recorded until you
          confirm the submission yourself.
        </p>

        {plan && !plan.ok && (
          <div className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50/60 p-3.5">
            <CircleAlert className="mt-px size-4.5 shrink-0 text-red-500" strokeWidth={1.75} />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-red-700">The pasted text is not valid JSON</p>
              <p className="mt-0.5 break-words text-[12.5px] leading-relaxed text-red-600">{plan.parseError}</p>
            </div>
          </div>
        )}

        {plan?.ok && counts && (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
              <span className="text-gray-400">Validation:</span>
              {counts.valid > 0 && <span className="text-emerald-600">{counts.valid} ready</span>}
              {counts.duplicate > 0 && <span className="text-amber-600">{counts.duplicate} already imported</span>}
              {counts.possible > 0 && <span className="text-amber-600">{counts.possible} to review</span>}
              {counts.invalid > 0 && <span className="text-red-600">{counts.invalid} with errors</span>}
            </div>
            <div className="space-y-3">
              {plan.items.map((item) => (
                <ImportItemCard
                  key={item.index}
                  item={item}
                  selected={selected.has(item.index)}
                  onToggle={(next) => toggle(item.index, next)}
                  onClose={onClose}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function ImportItemCard({
  item,
  selected,
  onToggle,
  onClose,
}: {
  item: ImportPlanItem;
  selected: boolean;
  onToggle: (next: boolean) => void;
  onClose: () => void;
}) {
  const job = item.job;
  const meta = STATUS_META[item.status];
  const canImport = item.status === "valid" || item.status === "possible_duplicate";
  const title =
    job && (job.company || job.position)
      ? `${job.company || "Unnamed company"} — ${job.position || "Unnamed position"}`
      : `Job ${item.index + 1}`;

  return (
    <div className={cn("rounded-xl border p-4", meta.card)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold text-gray-900">{title}</p>
          {job && (
            <p className="mt-0.5 text-xs text-gray-400">
              {[job.location, job.workArrangement, job.employmentType].filter(Boolean).join(" · ") ||
                "No location, arrangement or type given"}
            </p>
          )}
        </div>
        <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium", meta.badge)}>
          {meta.icon}
          {meta.label}
        </span>
      </div>

      {item.errors.length > 0 && (
        <ul className="mt-2.5 space-y-1">
          {item.errors.map((error) => (
            <li key={error} className="flex gap-1.5 text-xs leading-relaxed text-red-600">
              <CircleAlert className="mt-px size-3.5 shrink-0" />
              <span className="min-w-0 break-words">{error}</span>
            </li>
          ))}
        </ul>
      )}
      {item.warnings.length > 0 && (
        <ul className="mt-2.5 space-y-1">
          {item.warnings.map((warning) => (
            <li key={warning} className="flex gap-1.5 text-xs leading-relaxed text-amber-600">
              <TriangleAlert className="mt-px size-3.5 shrink-0" />
              <span className="min-w-0 break-words">{warning}</span>
            </li>
          ))}
        </ul>
      )}

      {item.status === "duplicate" && item.duplicateOf && (
        <div className="mt-2.5 rounded-lg bg-amber-50/80 p-3 text-[12.5px] leading-relaxed text-amber-800">
          This advertisement has already been imported as{" "}
          <Link
            to={`/applications/${item.duplicateOf.id}`}
            onClick={onClose}
            className="font-semibold underline underline-offset-2"
          >
            {item.duplicateOf.company} — {item.duplicateOf.position}
          </Link>
          . It will not be imported again.
        </div>
      )}
      {item.status === "possible_duplicate" && item.duplicateOf && (
        <div className="mt-2.5 rounded-lg bg-amber-50/80 p-3 text-[12.5px] leading-relaxed text-amber-800">
          An application with the same company and position already exists:{" "}
          <Link
            to={`/applications/${item.duplicateOf.id}`}
            onClick={onClose}
            className="font-semibold underline underline-offset-2"
          >
            {item.duplicateOf.company} — {item.duplicateOf.position}
          </Link>
          . Review it — leave this off to skip, or turn it on to import anyway.
        </div>
      )}

      {job && item.status !== "invalid" && (
        <div className="mt-3 space-y-3">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
            <Fact label="Location" value={job.location} />
            <Fact label="Work arrangement" value={job.workArrangement} />
            <Fact label="Employment type" value={job.employmentType} />
            <Fact label="Salary" value={job.salary} />
            <Fact label="Published" value={job.publishedAt} />
            <Fact label="Deadline" value={job.applicationDeadline} />
            <Fact label="Source" value={job.source} />
          </dl>

          {(job.jobUrl || job.canonicalUrl) && (
            <div className="flex flex-wrap gap-2">
              {job.jobUrl && (
                <a
                  href={job.jobUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-surface px-2 py-1 text-xs font-medium text-cobalt-600 transition hover:border-cobalt-200 hover:bg-cobalt-50/60"
                >
                  <ExternalLink className="size-3" />
                  Advertisement
                </a>
              )}
              {job.canonicalUrl && (
                <a
                  href={job.canonicalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-surface px-2 py-1 text-xs font-medium text-cobalt-600 transition hover:border-cobalt-200 hover:bg-cobalt-50/60"
                >
                  <ExternalLink className="size-3" />
                  Canonical URL
                </a>
              )}
            </div>
          )}

          {job.description && (
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-gray-400">Description</p>
              <p className="mt-1 max-h-28 overflow-y-auto whitespace-pre-wrap rounded-lg bg-gray-50/70 p-2.5 text-[12.5px] leading-relaxed text-gray-600">
                {job.description}
              </p>
            </div>
          )}

          <div className="space-y-1">
            <SummaryRow label="Requirements" items={job.requirements} />
            <SummaryRow label="Qualifications" items={job.qualifications} />
            <SummaryRow label="Language requirements" items={job.languageRequirements} />
            {job.notes && <SummaryRow label="Notes" items={[job.notes]} />}
          </div>

          {canImport && (
            <div className="flex items-center justify-between border-t border-gray-200/70 pt-2.5">
              <Toggle
                checked={selected}
                onChange={onToggle}
                label={item.status === "possible_duplicate" ? "Import anyway" : "Include in import"}
              />
              <span className="text-xs text-gray-400">{selected ? "Will be imported" : "Skipped"}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="min-w-0">
      <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-gray-400">{label}</dt>
      <dd className="mt-0.5 truncate text-[12.5px] font-medium text-gray-700" title={value}>
        {value}
      </dd>
    </div>
  );
}

function SummaryRow({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <p className="text-xs leading-relaxed">
      <span className="font-semibold text-gray-500">{label}:</span>{" "}
      <span className="text-gray-600">{items.join(" · ")}</span>
    </p>
  );
}
