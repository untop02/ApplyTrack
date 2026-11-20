import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { INTERVIEW_MODES, INTERVIEW_STAGES } from "@/lib/constants";
import { useStore } from "@/store/StoreContext";
import type { Interview, InterviewInput, InterviewMode } from "@/types";

const DURATIONS = ["30", "45", "60", "90"];

export function InterviewForm({
  open,
  onClose,
  initial,
  defaultApplicationId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Interview;
  defaultApplicationId?: string;
  onSaved?: () => void;
}) {
  const { data, addInterview, updateInterview } = useStore();
  const { toast } = useToast();
  const editing = Boolean(initial);

  const [applicationId, setApplicationId] = useState("");
  const [stage, setStage] = useState(INTERVIEW_STAGES[0]);
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [time, setTime] = useState("10:00");
  const [duration, setDuration] = useState("45");
  const [mode, setMode] = useState<InterviewMode>("video");
  const [interviewers, setInterviewers] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setApplicationId(initial?.applicationId ?? defaultApplicationId ?? data.applications[0]?.id ?? "");
    setStage(initial?.stage ?? INTERVIEW_STAGES[0]!);
    setDate(initial ? format(new Date(initial.at), "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"));
    setTime(initial ? format(new Date(initial.at), "HH:mm") : "10:00");
    setDuration(String(initial?.durationMin ?? 45));
    setMode(initial?.mode ?? "video");
    setInterviewers(initial?.interviewers.join(", ") ?? "");
    setNotes(initial?.notes ?? "");
    setError(null);
  }, [open, initial, defaultApplicationId, data.applications]);

  const appOptions = useMemo(
    () =>
      data.applications
        .slice()
        .sort((a, b) => a.company.localeCompare(b.company))
        .map((a) => ({ value: a.id, label: `${a.company} — ${a.position}` })),
    [data.applications],
  );

  const submit = () => {
    if (!applicationId) {
      setError("Choose an application first");
      return;
    }
    const at = new Date(`${date}T${time}:00`).toISOString();
    const input: InterviewInput = {
      applicationId,
      stage,
      at,
      durationMin: Number(duration),
      mode,
      interviewers: interviewers
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      notes: notes.trim() || undefined,
    };
    if (editing && initial) {
      updateInterview(initial.id, input);
      toast({ title: "Interview updated" });
    } else {
      addInterview(input);
      toast({ title: "Interview scheduled", description: `${stage} · ${format(new Date(at), "MMM d, h:mm a")}` });
    }
    onSaved?.();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit interview" : "Schedule interview"}
      description={editing ? "Adjust the details of this interview." : "Add an interview to your calendar."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>{editing ? "Save changes" : "Schedule"}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Application" error={error ?? undefined} className="sm:col-span-2">
          <Select value={applicationId || null} onChange={setApplicationId} options={appOptions} placeholder="Select an application…" />
        </Field>
        <Field label="Stage">
          <Select value={stage} onChange={setStage} options={INTERVIEW_STAGES.map((s) => ({ value: s, label: s }))} />
        </Field>
        <Field label="Mode">
          <Select value={mode} onChange={(v) => setMode(v as InterviewMode)} options={INTERVIEW_MODES.map((m) => ({ value: m.value, label: m.label }))} />
        </Field>
        <Field label="Date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Time">
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
        <Field label="Duration">
          <Select value={duration} onChange={setDuration} options={DURATIONS.map((d) => ({ value: d, label: `${d} min` }))} />
        </Field>
        <Field label="Interviewers" hint="Comma separated">
          <Input value={interviewers} onChange={(e) => setInterviewers(e.target.value)} placeholder="Sarah Miles, David Chen" />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Prep notes, questions to ask…" />
        </Field>
      </div>
    </Modal>
  );
}
