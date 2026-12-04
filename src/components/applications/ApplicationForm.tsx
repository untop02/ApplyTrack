import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { TriangleAlert } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { CURRENCIES, PRIORITIES, SOURCES, STAGES, STAGE_META, WORK_MODES } from "@/lib/constants";
import { findDuplicate } from "@/lib/jobImport";
import { deadlineOf } from "@/lib/deadlines";
import { cn, normalizeUrl } from "@/lib/utils";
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
  const { data, addApplication, updateApplication, addNote, addFollowUp, setStage, recordSubmission } = useStore();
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
  const [deadline, setDeadline] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{ company?: string; position?: string; salary?: string; jobUrl?: string }>({});

  // Non-blocking hint: the same posting (URL) or company + position is already tracked.
  const duplicate = useMemo(() => {
    if (!open || !company.trim() || !position.trim()) return null;
    const others = data.applications.filter((a) => a.id !== initial?.id);
    return findDuplicate(
      { company, position, jobUrl: normalizeUrl(jobUrl), canonicalUrl: null },
      others,
    );
  }, [open, company, position, jobUrl, data.applications, initial?.id]);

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
    setDeadline(initial ? (deadlineOf(initial) ?? "") : "");
    setNotes("");
    setErrors({});
  }, [open, initial]);

  const submit = () => {
    const nextErrors: typeof errors = {};
    if (!company.trim()) nextErrors.company = "Company is required";
    if (!position.trim()) nextErrors.position = "Position is required";
    if (salaryMin && salaryMax && Number(salaryMin) > Number(salaryMax)) {
      nextErrors.salary = "Minimum is higher than maximum";
    }
    const url = jobUrl.trim() ? normalizeUrl(jobUrl) : null;
    if (jobUrl.trim() && !url) nextErrors.jobUrl = "Enter a web address, e.g. https://firma.fi/jobs/123";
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
      jobUrl: url ?? undefined,
      priority,
      // Clearing the field must also hide a deadline that came with an import.
      deadline: submitted ? initial?.deadline : deadline || (initial?.imported?.applicationDeadline ? null : undefined),
    };
    const followUpIso = nextFollowUp ? toIso(nextFollowUp) : undefined;

    if (editing && initial) {
      updateApplication(initial.id, base);
      // A new follow-up date becomes a real reminder (shown on Follow-ups);
      // the denormalised nextFollowUp then follows the reminders.
      if (nextFollowUp !== dateValue(initial.nextFollowUp)) {
        if (followUpIso) {
          addFollowUp({ applicationId: initial.id, type: "email", dueAt: followUpIso, note: "Follow up on application" });
        } else {
          updateApplication(initial.id, { nextFollowUp: undefined });
        }
      }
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
        nextFollowUp: followUpIso,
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

        {duplicate && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-[13px] text-amber-800 sm:col-span-2">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <p>
              {duplicate.kind === "url" ? "This job posting is already tracked" : "You already track this role"}:{" "}
              <Link
                to={`/applications/${duplicate.application.id}`}
                onClick={onClose}
                className="font-semibold underline decoration-amber-400 underline-offset-2 hover:text-amber-900"
              >
                {duplicate.application.company} — {duplicate.application.position}
              </Link>
              . You can still save this one.
            </p>
          </div>
        )}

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
        {!submitted && (
          <Field label="Apply by" hint="The posting's deadline — shown on the dashboard until you send it">
            <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </Field>
        )}
        <Field label="Salary min (annual)" error={errors.salary}>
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
        <Field label="Job posting URL" className="sm:col-span-2" error={errors.jobUrl}>
          <Input
            value={jobUrl}
            onChange={(e) => setJobUrl(e.target.value)}
            onBlur={() => {
              const url = normalizeUrl(jobUrl);
              if (url) setJobUrl(url);
            }}
            placeholder="https://…"
            invalid={Boolean(errors.jobUrl)}
          />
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
