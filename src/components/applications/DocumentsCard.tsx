import { useEffect, useMemo, useState } from "react";
import { ClipboardCopy, FileText } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Field, Input, Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/store/StoreContext";
import type { Application } from "@/types";

/**
 * What was actually sent: the CV version and the cover letter. Worth having
 * at hand when the employer calls back weeks later.
 */
export function DocumentsCard({ app }: { app: Application }) {
  const { data, updateApplication } = useStore();
  const { toast } = useToast();
  const [resume, setResume] = useState(app.documents?.resume ?? "");
  const [letter, setLetter] = useState(app.documents?.coverLetter ?? "");

  // Pick up changes made elsewhere (another tab, an undo) when nothing is being edited here.
  const savedResume = app.documents?.resume ?? "";
  const savedLetter = app.documents?.coverLetter ?? "";
  useEffect(() => setResume(savedResume), [savedResume]);
  useEffect(() => setLetter(savedLetter), [savedLetter]);

  // CV versions used before, most frequent first, as suggestions.
  const versions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of data.applications) {
      const v = a.documents?.resume?.trim();
      if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  }, [data.applications]);

  const dirty = resume.trim() !== savedResume || letter.trim() !== savedLetter.trim();
  const save = () => {
    const documents = { resume: resume.trim() || undefined, coverLetter: letter.trim() || undefined };
    updateApplication(app.id, { documents: documents.resume || documents.coverLetter ? documents : undefined });
    toast({ title: "Documents saved" });
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(savedLetter);
      toast({ title: "Cover letter copied" });
    } catch {
      toast({ title: "Couldn't copy", description: "Your browser blocked clipboard access.", variant: "error" });
    }
  };

  const listId = `cv-versions-${app.id}`;
  return (
    <Card>
      <CardHeader
        title="Documents sent"
        description="The CV version and cover letter you used — handy when they call back"
        action={
          savedLetter ? (
            <Button size="sm" variant="ghost" onClick={copy}>
              <ClipboardCopy className="size-3.5" />
              Copy letter
            </Button>
          ) : undefined
        }
      />
      <CardContent className="space-y-4 pt-4">
        <Field label="CV version" hint={versions.length ? "Pick one you've used before or type a new name" : undefined}>
          <Input value={resume} onChange={(e) => setResume(e.target.value)} list={listId} placeholder="e.g. CV 2026-11 (frontend)" />
          <datalist id={listId}>
            {versions.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </Field>
        <Field label="Cover letter">
          <Textarea
            value={letter}
            onChange={(e) => setLetter(e.target.value)}
            placeholder="Paste the cover letter or application text you sent…"
            rows={6}
          />
        </Field>
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs text-gray-400">
            <FileText className="size-3.5" />
            {savedLetter ? `${savedLetter.trim().split(/\s+/).length} words saved` : "Nothing saved yet"}
          </p>
          <div className="flex gap-2">
            {dirty && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setResume(savedResume);
                  setLetter(savedLetter);
                }}
              >
                Discard
              </Button>
            )}
            <Button size="sm" onClick={save} disabled={!dirty}>
              Save
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
