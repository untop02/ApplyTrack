import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/store/StoreContext";
import type { Application } from "@/types";

/** Record or clear the real date an application was submitted. */
export function SubmissionDateForm({
  open,
  onClose,
  app,
}: {
  open: boolean;
  onClose: () => void;
  app: Application | null;
}) {
  const { recordSubmission } = useStore();
  const { toast } = useToast();
  const [date, setDate] = useState("");

  useEffect(() => {
    if (open) setDate(app?.submittedAt ? app.submittedAt.slice(0, 10) : "");
  }, [open, app]);

  const save = () => {
    if (!app) return;
    recordSubmission(app.id, date || null);
    toast({
      title: date ? "Submission date saved" : "Submission confirmed without a date",
      description: `${app.company} — ${app.position}`,
    });
    onClose();
  };

  const clear = () => {
    if (!app) return;
    recordSubmission(app.id, null);
    toast({ title: "Submission date cleared", description: `${app.company} — ${app.position}`, variant: "info" });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Submission date"
      description="Enter the date you actually sent this application. Leave it empty if you're not sure — you can add it later."
      size="sm"
      footer={
        <>
          {app?.submittedAt && (
            <Button variant="ghost" size="sm" className="mr-auto text-gray-500 hover:text-gray-700" onClick={clear}>
              Clear date
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save</Button>
        </>
      }
    >
      <Field label="Submitted on" hint="Used for timelines and analytics">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} autoFocus />
      </Field>
    </Modal>
  );
}
