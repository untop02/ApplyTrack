import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/store/StoreContext";
import type { Contact } from "@/types";

export function ContactForm({
  open,
  onClose,
  applicationId,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  applicationId: string;
  /** When given, the form edits this contact instead of adding a new one. */
  initial?: Contact;
}) {
  const { addContact, updateContact } = useStore();
  const editing = Boolean(initial);
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? "");
    setRole(initial?.role ?? "");
    setEmail(initial?.email ?? "");
    setPhone(initial?.phone ?? "");
    setError(null);
  }, [open, initial]);

  const submit = () => {
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    const contact = {
      name: name.trim(),
      role: role.trim() || "Contact",
      email: email.trim() || undefined,
      phone: phone.trim() || undefined,
    };
    if (initial) {
      updateContact(applicationId, initial.id, contact);
      toast({ title: "Contact updated", description: contact.name });
    } else {
      addContact(applicationId, contact);
      toast({ title: "Contact added", description: contact.name });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit contact" : "Add contact"}
      description={editing ? "Update this person's details." : "Keep track of the people you talk to during this process."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit}>{editing ? "Save changes" : "Add contact"}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Name" error={error ?? undefined}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Sarah Miles" autoFocus />
        </Field>
        <Field label="Role">
          <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Recruiter" />
        </Field>
        <Field label="Email">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="sarah@company.com" />
        </Field>
        <Field label="Phone">
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 555 000 1234" />
        </Field>
      </div>
    </Modal>
  );
}
