import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { CURRENCIES, PRIORITIES, SOURCES, STAGES, STAGE_META, WORK_MODES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";
import type { Application, ApplicationInput, Priority, Stage, WorkMode } from "@/types";

const dateValue = (iso?: string | null) => (iso ? iso.slice(0, 10) : "");
const toIso = (v: string) => new Date(`${v}T12:00:00`).toISOString();

const NOT_SET = "__not_set";

export function ApplicationForm({
  open,
  onClose,
  initial,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Application;
  onSaved?: (app: Application) => void;
}) {
  const { addApplication, updateApplication, addNote, setStage, recordSubmission } = useStore();
  const { toast } = useToast();
  const editing = Boolean(initial);

  const [company, setCompany] = useState("");
  const [position, setPosition] = useState("");
  const [location, setLocation] = useState("");
  const [workMode, setWorkMode] = useState<string>(NOT_SET);
  const [submitted, setSubmitted] = useState(true);
  const [submittedAt, setSubmittedAt] = useState("");
  const [stage, setStageValue] = useState<Stage>("awaiting_response");
  const [source, setSource] = useState<string>(NOT_SET);
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [nextFollowUp, setNextFollowUp] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{ company?: string; position?: string }>({});

  useEffect(() => {
    if (!open) return;
    setCompany(initial?.company ?? "");
    setPosition(initial?.position ?? "");
    setLocation(initial?.location ?? "");
    setWorkMode(initial?.workMode ?? NOT_SET);
    setSubmitted(initial ? initial.status === "submitted" : true);
    setSubmittedAt(dateValue(initial?.submittedAt));
    setStageValue(initial?.stage ?? "awaiting_response");
    setSource(initial?.source ?? NOT_SET);
    setSalaryMin(initial?.salaryMin ? String(initial.salaryMin) : "");
    setSalaryMax(initial?.salaryMax ? String(initial.salaryMax) : "");
    setCurrency(initial?.currency ?? "EUR");
    setNextFollowUp(dateValue(initial?.nextFollowUp));
    setJobUrl(initial?.jobUrl ?? "");
    setPriority(initial?.priority ?? "medium");
    setNotes("");
    setErrors({});
  }, [open, initial]);

  const submit = () => {
    const nextErrors: typeof errors = {};
    if (!company.trim()) nextErrors.company = "Company is required";
    if (!position.trim()) nextErrors.position = "Position is required";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const base = {
      company: company.trim(),
      position: position.trim(),
      location: location.trim() || undefined,
      workMode: workMode === NOT_SET ? undefined : (workMode as WorkMode),
      source: source === NOT_SET ? undefined : source,
      salaryMin: salaryMin ? Number(salaryMin) : undefined,
      salaryMax: salaryMax ? Number(salaryMax) : undefined,
      currency,
      nextFollowUp: nextFollowUp ? toIso(nextFollowUp) : undefined,
      jobUrl: jobUrl.trim() || undefined,
      priority,
    };

    if (editing && initial) {
      updateApplication(initial.id, base);
      // Apply stage and submission-date changes through the store so the
      // timeline, outcome and response flags stay consistent.
      if (initial.status === "submitted" || submitted) {
        if (submitted && stage !== initial.stage) setStage(initial.id, stage);
        if ((initial.submittedAt ? initial.submittedAt.slice(0, 10) : "") !== submittedAt) {
          recordSubmission(initial.id, submittedAt || null);
        }
      }
      toast({ title: "Application updated", description: `${base.company} — ${base.position}` });
      onSaved?.(initial);
    } else {
      const input: ApplicationInput = {
        ...base,
        status: submitted ? "submitted" : "tracked",
        submissionConfirmed: submitted,
        submittedAt: submitted && submittedAt ? toIso(submittedAt) : null,
        stage: submitted ? stage : "awaiting_response",
        responseReceived: false,
        outcome: null,
      };
      const app = addApplication(input);
      if (notes.trim()) addNote(app.id, notes.trim());
      toast({ title: "Application added", description: `${input.company} — ${input.position}` });
      onSaved?.(app);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit application" : "Add application"}
      description={editing ? "Update the details of this application." : "Track a new opportunity in your pipeline."}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>{editing ? "Save changes" : "Add application"}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Company" error={errors.company}>
          <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. HSL" invalid={Boolean(errors.company)} autoFocus />
        </Field>
        <Field label="Position" error={errors.position}>
          <Input value={position} onChange={(e) => setPosition(e.target.value)} placeholder="e.g. Frontend Engineer" invalid={Boolean(errors.position)} />
        </Field>

        {/* Submission status */}
        <div className="sm:col-span-2">
          <p className="mb-2 text-[13px] font-medium text-gray-700">Status</p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: false, label: "Tracked", hint: "Saved, not sent yet" },
                { value: true, label: "Submitted", hint: "Application sent" },
              ] as const
            ).map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                disabled={editing}
                onClick={() => setSubmitted(opt.value)}
                className={cn(
                  "rounded-xl border px-3.5 py-2.5 text-left transition-all disabled:opacity-60",
                  submitted === opt.value
                    ? "border-cobalt-400 bg-cobalt-50/60 ring-2 ring-cobalt-500/10"
                    : "border-gray-200 bg-surface hover:border-gray-300",
                )}
              >
                <p className="text-[13px] font-semibold text-gray-800">{opt.label}</p>
                <p className="text-xs text-gray-400">{opt.hint}</p>
              </button>
            ))}
          </div>
          {editing && (
            <p className="mt-1.5 text-xs text-gray-400">
              Use the application's action menu or detail page to change status and stage.
            </p>
          )}
        </div>

        {submitted && (
          <>
            <Field label="Submitted on" hint="Optional — add the real date later">
              <Input type="date" value={submittedAt} onChange={(e) => setSubmittedAt(e.target.value)} />
            </Field>
            <Field label="Stage">
              <Select
                ariaLabel="Stage"
                value={stage}
                onChange={(v) => setStageValue(v as Stage)}
                options={STAGES.map((s) => ({ value: s, label: STAGE_META[s].label, dot: STAGE_META[s].dot }))}
              />
            </Field>
          </>
        )}

        <Field label="Location">
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Helsinki" />
        </Field>
        <Field label="Work mode">
          <Select
            ariaLabel="Work mode"
            value={workMode}
            onChange={setWorkMode}
            options={[{ value: NOT_SET, label: "Not set" }, ...WORK_MODES.map((w) => ({ value: w.value, label: w.label }))]}
          />
        </Field>
        <Field label="Source">
          <Select
            ariaLabel="Source"
            value={source}
            onChange={setSource}
            options={[{ value: NOT_SET, label: "Not set" }, ...SOURCES.map((s) => ({ value: s, label: s }))]}
          />
        </Field>
        <Field label="Priority">
          <Select
            ariaLabel="Priority"
            value={priority}
            onChange={(v) => setPriority(v as Priority)}
            options={PRIORITIES.map((p) => ({ value: p.value, label: p.label }))}
          />
        </Field>
        <Field label="Salary min (annual)">
          <Input type="number" min={0} step={1000} value={salaryMin} onChange={(e) => setSalaryMin(e.target.value)} placeholder="48000" />
        </Field>
        <Field label="Salary max (annual)">
          <Input type="number" min={0} step={1000} value={salaryMax} onChange={(e) => setSalaryMax(e.target.value)} placeholder="60000" />
        </Field>
        <Field label="Currency">
          <Select ariaLabel="Currency" value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
        </Field>
        <Field label="Next follow-up" hint="Creates a follow-up reminder">
          <Input type="date" value={nextFollowUp} onChange={(e) => setNextFollowUp(e.target.value)} />
        </Field>
        <Field label="Job posting URL" className="sm:col-span-2">
          <Input value={jobUrl} onChange={(e) => setJobUrl(e.target.value)} placeholder="https://…" />
        </Field>
        {!editing && (
          <Field label="Initial note" className="sm:col-span-2">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything worth remembering about this role…" />
          </Field>
        )}
      </div>
    </Modal>
  );
}
