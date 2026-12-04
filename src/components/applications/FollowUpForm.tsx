import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { FOLLOW_UP_TYPES } from "@/lib/constants";
import { fmtDate } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";
import type { FollowUp, FollowUpType } from "@/types";

export function FollowUpForm({
  open,
  onClose,
  initial,
  defaultApplicationId,
  defaultDueAt,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  initial?: FollowUp;
  defaultApplicationId?: string;
  /** Optional pre-set due date (yyyy-MM-dd) for new follow-ups. */
  defaultDueAt?: string;
  onSaved?: () => void;
}) {
  const { data, addFollowUp, updateFollowUp } = useStore();
  const { toast } = useToast();
  const editing = Boolean(initial);

  const [applicationId, setApplicationId] = useState("");
  const [type, setType] = useState<FollowUpType>("email");
  const [dueAt, setDueAt] = useState(format(new Date(), "yyyy-MM-dd"));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setApplicationId(initial?.applicationId ?? defaultApplicationId ?? "");
    setType(initial?.type ?? "email");
    setDueAt(initial ? initial.dueAt.slice(0, 10) : (defaultDueAt ?? format(new Date(), "yyyy-MM-dd")));
    setNote(initial?.note ?? "");
    setError(null);
  }, [open, initial, defaultApplicationId, defaultDueAt]);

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
    const due = new Date(`${dueAt}T12:00:00`).toISOString();
    if (editing && initial) {
      updateFollowUp(initial.id, { applicationId, type, dueAt: due, note: note.trim() || undefined });
      toast({ title: "Follow-up updated" });
    } else {
      addFollowUp({ applicationId, type, dueAt: due, note: note.trim() || undefined });
      toast({ title: "Follow-up added", description: `Due ${fmtDate(due)}` });
    }
    onSaved?.();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit follow-up" : "New follow-up"}
      description={editing ? "Adjust this reminder." : "Remind yourself to check back on an application."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>{editing ? "Save changes" : "Add follow-up"}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Application" error={error ?? undefined} className="sm:col-span-2">
          <Select ariaLabel="Application" value={applicationId || null} onChange={setApplicationId} options={appOptions} placeholder="Select an application…" />
        </Field>
        <Field label="Type">
          <Select ariaLabel="Type" value={type} onChange={(v) => setType(v as FollowUpType)} options={FOLLOW_UP_TYPES.map((t) => ({ value: t.value, label: t.label }))} />
        </Field>
        <Field label="Due date">
          <Input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
        </Field>
        <Field label="Note" className="sm:col-span-2">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Ask about timeline" />
        </Field>
      </div>
    </Modal>
  );
}
