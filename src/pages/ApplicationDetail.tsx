import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CircleCheck,
  CircleX,
  Clock,
  Ellipsis,
  ExternalLink,
  Flag,
  Globe,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Send,
  StickyNote,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge, Chip, AppStateBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { ConfirmModal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/Input";
import { Menu } from "@/components/ui/Menu";
import { Select } from "@/components/ui/Select";
import { Tabs } from "@/components/ui/Tabs";
import { Textarea } from "@/components/ui/Input";
import { Toggle } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/Toast";
import { AppActionMenu } from "@/components/applications/AppActionMenu";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { InterviewForm } from "@/components/applications/InterviewForm";
import { ContactForm } from "@/components/applications/ContactForm";
import { usePageTitle } from "@/hooks/useHooks";
import { eventTitle, interviewsFor } from "@/lib/analytics";
import { downloadInterviewIcs } from "@/lib/ics";
import { awaitingResponseSummary, formatWaitingLabel, RESPONSE_HEALTH, timeToResponseDays } from "@/lib/responseTracking";
import {
  INTERVIEW_MODES,
  OUTCOME_META,
  OUTCOMES,
  PRIORITIES,
  STAGES,
  STAGE_META,
  STATE_META,
  WORK_MODE_LABEL,
  currentState,
} from "@/lib/constants";
import { DEADLINE_BADGE, deadlineInfo, deadlineOf } from "@/lib/deadlines";
import { InterviewExtras } from "@/components/interviews/InterviewExtras";
import { DocumentsCard } from "@/components/applications/DocumentsCard";
import { cn, safeHref, fmtMonth, fmtDate, fmtDateTime, fmtTime, formatSalary, relativeDays, timeAgo } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";
import type { Application, Contact, Interview, Note, Outcome, Stage } from "@/types";

export default function ApplicationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    data,
    setStage,
    setOutcome,
    setResponseReceived,
    recordSubmission,
    addNote,
    updateNote,
    deleteNote,
    deleteContact,
    deleteApplication,
    deleteInterview,
    updateInterview,
    updateApplication,
  } = useStore();
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [interviewForm, setInterviewForm] = useState<{ open: boolean; initial?: Interview }>({ open: false });
  const [contactForm, setContactForm] = useState<{ open: boolean; initial?: Contact }>({ open: false });
  const [noteDraft, setNoteDraft] = useState("");
  const [editingNote, setEditingNote] = useState<{ id: string; body: string } | null>(null);
  const [dateDraft, setDateDraft] = useState("");

  const app = data.applications.find((a) => a.id === id);
  usePageTitle(app ? `${app.company} — ${app.position}` : "Not found");

  const interviews = useMemo(() => (app ? interviewsFor(data.interviews, app.id) : []), [app, data.interviews]);

  useEffect(() => {
    if (app) setDateDraft(app.submittedAt ? app.submittedAt.slice(0, 10) : "");
  }, [app?.submittedAt, app]);

  if (!app) {
    return (
      <Card>
        <EmptyState
          icon={Building2}
          title="Application not found"
          description="This application may have been deleted."
          action={
            <Button variant="secondary" onClick={() => navigate("/applications")}>
              <ArrowLeft className="size-4" />
              Back to applications
            </Button>
          }
        />
      </Card>
    );
  }

  const state = currentState(app);
  const deadline = deadlineInfo(app);
  const salary = formatSalary(app.salaryMin, app.salaryMax, app.currency);

  const changeStage = (stage: Stage) => {
    if (stage === app.stage && !app.outcome) return;
    setStage(app.id, stage);
    toast({ title: `Moved to ${STAGE_META[stage].label}`, description: `${app.company} — ${app.position}` });
  };

  const changeOutcome = (outcome: Outcome | null) => {
    if (outcome === app.outcome) return;
    setOutcome(app.id, outcome);
    toast({
      title: outcome ? `Marked as ${OUTCOME_META[outcome].label.toLowerCase()}` : "Outcome cleared",
      description: `${app.company} — ${app.position}`,
      variant: outcome === "rejected" || outcome === "no_response" ? "info" : "success",
    });
  };

  const sent = app.status === "submitted";
  const markSentToday = () => {
    const before = app;
    recordSubmission(app.id, format(new Date(), "yyyy-MM-dd"));
    toast({
      title: "Marked as sent today",
      description: `${app.company} — ${app.position}`,
      action: { label: "Undo", onClick: () => updateApplication(before.id, before) },
    });
  };

  const saveDate = () => {
    recordSubmission(app.id, dateDraft || null);
    toast({
      title: dateDraft ? "Submission date saved" : "Submission date cleared",
      description: `${app.company} — ${app.position}`,
    });
  };

  const saveNoteEdit = () => {
    if (!editingNote || !editingNote.body.trim()) return;
    const original = app.notes.find((n) => n.id === editingNote.id);
    if (original && original.body !== editingNote.body.trim()) {
      updateNote(app.id, editingNote.id, editingNote.body.trim());
      toast({ title: "Note updated" });
    }
    setEditingNote(null);
  };

  const submitNote = () => {
    if (!noteDraft.trim()) return;
    addNote(app.id, noteDraft.trim());
    setNoteDraft("");
    toast({ title: "Note added" });
  };

  return (
    <div className="space-y-5">
      {/* Back */}
      <Link
        to="/applications"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-gray-500 transition hover:text-gray-900"
      >
        <ArrowLeft className="size-4" />
        Applications
      </Link>

      {/* ── Header card ──────────────────────────────── */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 gap-4">
            <Avatar name={app.company} size="xl" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-semibold tracking-tight text-gray-900">{app.company}</h1>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={state}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.18 }}
                  >
                    <AppStateBadge app={app} />
                  </motion.span>
                </AnimatePresence>
                {app.priority === "high" && (
                  <Badge className="bg-red-50 text-red-600">
                    <Flag className="size-3" />
                    High priority
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-sm text-gray-500">{app.position}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {app.location && (
                  <Chip>
                    <MapPin className="size-3.5 text-gray-400" />
                    {app.location}
                  </Chip>
                )}
                {app.workMode && (
                  <Chip>
                    <Globe className="size-3.5 text-gray-400" />
                    {WORK_MODE_LABEL[app.workMode]}
                  </Chip>
                )}
                {app.source && (
                  <Chip>
                    <ArrowRight className="size-3.5 text-gray-400" />
                    via {app.source}
                  </Chip>
                )}
                {deadline && (
                  <span className={cn("inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium", DEADLINE_BADGE[deadline.tone])}>
                    <CalendarClock className="size-3.5" />
                    Apply by {fmtDate(deadline.date)} · {deadline.label.toLowerCase()}
                  </span>
                )}
                {safeHref(app.jobUrl) && (
                  <a href={safeHref(app.jobUrl)} target="_blank" rel="noreferrer" className="transition-opacity hover:opacity-80">
                    <Chip className="text-cobalt-600">
                      <ExternalLink className="size-3.5" />
                      Job posting
                    </Chip>
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {sent ? (
              <Select
                ariaLabel="Change stage"
                size="sm"
                className="w-44"
                value={app.stage}
                onChange={(v) => changeStage(v as Stage)}
                options={STAGES.map((s) => ({ value: s, label: STAGE_META[s].label, dot: STAGE_META[s].dot }))}
              />
            ) : (
              app.outcome === null && (
                <Button size="sm" onClick={markSentToday}>
                  <Send className="size-4" />
                  Mark as sent today
                </Button>
              )
            )}
            <AppActionMenu
              app={app}
              onEdit={() => setEditOpen(true)}
              onDelete={() => setDeleteOpen(true)}
              width="w-56"
              trigger={({ toggle }) => (
                <Button variant="secondary" size="sm" onClick={toggle} aria-label="Application actions">
                  <Ellipsis className="size-4" />
                </Button>
              )}
            />
          </div>
        </div>

        {/* Meta strip */}
        <div className="grid grid-cols-2 gap-px border-t border-gray-200/70 bg-gray-200/60 sm:grid-cols-5">
          {sent ? (
            <>
              <MetaCell
                label="Submitted"
                value={app.submittedAt ? fmtDate(app.submittedAt) : "Not recorded"}
                sub={app.submittedAt ? relativeDays(app.submittedAt) : "Add the real date below"}
                tone={app.submittedAt ? undefined : "amber"}
              />
              <MetaCell label="Stage" value={STAGE_META[app.stage].label} sub={timeAgo(app.updatedAt)} />
              <MetaCell
                label="Response"
                value={app.responseReceived ? "Received" : "Awaiting"}
                tone={app.responseReceived ? "green" : undefined}
              />
            </>
          ) : (
            <>
              <MetaCell label="Submitted" value="Not sent yet" sub={`Saved ${timeAgo(app.createdAt)}`} />
              <MetaCell label="Stage" value="—" sub="Starts once it's sent" />
              <MetaCell label="Response" value="—" />
            </>
          )}
          <ResponseTimeMeta app={app} />
          <MetaCell label="Salary" value={salary ?? "—"} icon={salary ? Banknote : undefined} />
        </div>
      </Card>

      {/* ── Tabs ─────────────────────────────────────── */}
      <Tabs
        value={tab}
        onChange={setTab}
        layoutId="detail-tabs"
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "interviews", label: "Interviews", count: interviews.length },
          { id: "notes", label: "Notes", count: app.notes.length },
          { id: "contacts", label: "Contacts", count: app.contacts.length },
        ]}
      />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {tab === "overview" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                <ProgressTimeline app={app} />

                {/* Record update — the personal-use quick actions */}
                <Card>
                  <CardHeader
                    title="Record update"
                    description="Update this application as real events happen"
                  />
                  <CardContent className="space-y-4 pt-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <Field label={sent ? "Submission date" : "Sent on"} className="flex-1">
                        <Input type="date" value={dateDraft} onChange={(e) => setDateDraft(e.target.value)} />
                      </Field>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={saveDate} disabled={dateDraft === (app.submittedAt ? app.submittedAt.slice(0, 10) : "")}>
                          <CalendarClock className="size-4" />
                          {sent ? "Save date" : "Mark as sent"}
                        </Button>
                        {app.submittedAt && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              recordSubmission(app.id, null);
                              toast({ title: "Submission date cleared", variant: "info" });
                            }}
                          >
                            Clear
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Stage">
                        <Select
                          ariaLabel="Stage"
                          value={app.stage}
                          onChange={(v) => changeStage(v as Stage)}
                          options={STAGES.map((s) => ({ value: s, label: STAGE_META[s].label, dot: STAGE_META[s].dot }))}
                        />
                      </Field>
                      <Field label="Outcome" hint="Concludes the process">
                        <Select
                          ariaLabel="Outcome"
                          value={app.outcome ?? ""}
                          onChange={(v) => changeOutcome(v === "" ? null : (v as Outcome))}
                          options={[
                            { value: "", label: "No outcome yet" },
                            ...OUTCOMES.map((o) => ({ value: o, label: OUTCOME_META[o].label, dot: OUTCOME_META[o].dot })),
                            { value: "offer", label: OUTCOME_META.offer.label, dot: OUTCOME_META.offer.dot },
                          ]}
                        />
                      </Field>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-gray-200/80 bg-gray-50/60 px-4 py-3.5">
                      <div>
                        <p className="text-[13.5px] font-medium text-gray-800">Response received</p>
                        <p className="mt-0.5 text-xs text-gray-500">Has the employer replied in any way?</p>
                      </div>
                      <Toggle
                        checked={app.responseReceived}
                        onChange={(checked) => {
                          setResponseReceived(app.id, checked);
                          toast({ title: checked ? "Response received" : "Marked as awaiting response" });
                        }}
                        label="Response received"
                      />
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader title="Details" />
                  <CardContent className="pt-4">
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
                      <Detail label="Source" value={app.source ?? "—"} />
                      <Detail label="Work mode" value={app.workMode ? WORK_MODE_LABEL[app.workMode] : "—"} />
                      <Detail label="Priority" value={PRIORITIES.find((p) => p.value === app.priority)?.label ?? "—"} />
                      <Detail label="Location" value={app.location ?? "—"} />
                      <Detail label="Salary range" value={salary ?? "—"} />
                      <Detail label="Currency" value={app.currency} />
                      {app.status !== "submitted" && (
                        <Detail label="Apply by" value={deadlineOf(app) ? fmtDate(deadlineOf(app)!) : "—"} />
                      )}
                    </dl>
                  </CardContent>
                </Card>

                <DocumentsCard app={app} />

                {app.imported && <ImportedJobCard app={app} />}
              </div>

              <Card className="h-fit">
                <CardHeader title="Updates" description="Your recorded timeline" />
                <CardContent className="pt-3">
                  {app.events.length === 0 ? (
                    <div className="flex flex-col items-center py-8 text-center">
                      <CalendarClock className="size-7 text-gray-300" strokeWidth={1.5} />
                      <p className="mt-3 text-[13px] font-medium text-gray-500">No updates yet</p>
                      <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-gray-400">
                        Stage changes, responses and outcomes you record will build this timeline.
                      </p>
                    </div>
                  ) : (
                    <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-gray-200">
                      {app.events
                        .slice()
                        .reverse()
                        .map((ev) => {
                          const meta =
                            ev.kind === "stage" && ev.detail
                              ? STATE_META[ev.detail as Stage]
                              : ev.kind === "outcome" && ev.detail
                                ? STATE_META[ev.detail as Outcome]
                                : null;
                          const label = eventTitle(ev);
                          return (
                            <li key={ev.id} className="relative flex gap-3">
                              <span
                                className={cn(
                                  "relative z-10 mt-1 size-3.5 shrink-0 rounded-full ring-4 ring-surface",
                                  meta ? meta.dot : "bg-cobalt-500",
                                )}
                              />
                              <div className="min-w-0 pb-1">
                                <p className="text-[13px] font-medium text-gray-800">{label}</p>
                                <p className="text-xs text-gray-400">{fmtDateTime(ev.at)}</p>
                              </div>
                            </li>
                          );
                        })}
                    </ol>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {tab === "interviews" && (
            <Card>
              <CardHeader
                title="Interview history"
                description="All interviews for this application"
                action={
                  <Button size="sm" onClick={() => setInterviewForm({ open: true })}>
                    <Plus className="size-4" />
                    Schedule
                  </Button>
                }
              />
              <CardContent className="pt-4">
                {interviews.length === 0 ? (
                  <EmptyState
                    icon={CalendarDays}
                    title="No interviews yet"
                    description="When you record an interview invitation for this application, it will appear here."
                    className="py-8"
                    action={
                      <Button size="sm" onClick={() => setInterviewForm({ open: true })}>
                        <Plus className="size-4" />
                        Record an interview
                      </Button>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {interviews.map((interview) => (
                      <li key={interview.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                        <div className="w-14 shrink-0 rounded-xl border border-gray-200 bg-gray-50 py-2 text-center">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                            {fmtMonth(interview.at)}
                          </p>
                          <p className="text-base font-bold tabular-nums text-gray-900">
                            {new Date(interview.at).getDate()}
                          </p>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] font-semibold text-gray-900">{interview.stage}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="size-3" />
                              {fmtTime(interview.at)} · {interview.durationMin} min
                            </span>
                            <span className="inline-flex items-center gap-1">
                              {interview.mode === "video" ? (
                                <Video className="size-3" />
                              ) : interview.mode === "phone" ? (
                                <Phone className="size-3" />
                              ) : (
                                <MapPin className="size-3" />
                              )}
                              {INTERVIEW_MODES.find((m) => m.value === interview.mode)?.label}
                            </span>
                            {interview.interviewers.length > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Users className="size-3" />
                                {interview.interviewers.join(", ")}
                              </span>
                            )}
                          </p>
                          {interview.notes && <p className="mt-1.5 text-xs leading-relaxed text-gray-500">{interview.notes}</p>}
                          <InterviewExtras
                            interview={interview}
                            upcoming={interview.outcome === "pending" && interview.at >= new Date().toISOString()}
                          />
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <OutcomeBadge outcome={interview.outcome} />
                          <Menu
                            label="Interview actions"
                            trigger={({ toggle }) => (
                              <button
                                type="button"
                                onClick={toggle}
                                aria-label="Interview actions"
                                className="grid size-8 place-items-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                              >
                                <Ellipsis className="size-4" />
                              </button>
                            )}
                            items={[
                              { label: "Edit details", icon: <Pencil />, onSelect: () => setInterviewForm({ open: true, initial: interview }) },
                              ...(interview.at >= new Date().toISOString()
                                ? [{ label: "Add to calendar (.ics)", icon: <CalendarCheck />, onSelect: () => downloadInterviewIcs(interview, app) }]
                                : []),
                              { label: "Mark as passed", icon: <CircleCheck />, separatorBefore: true, onSelect: () => markOutcome(interview.id, "passed") },
                              { label: "Mark as failed", icon: <CircleX />, onSelect: () => markOutcome(interview.id, "failed") },
                              { label: "Mark as pending", onSelect: () => markOutcome(interview.id, "pending") },
                              {
                                label: "Delete",
                                icon: <Trash2 />,
                                danger: true,
                                separatorBefore: true,
                                onSelect: () => {
                                  const undo = deleteInterview(interview.id);
                                  toast({ title: "Interview removed", variant: "info", action: { label: "Undo", onClick: undo } });
                                },
                              },
                            ]}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {tab === "notes" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-1">
                <CardHeader title="Add a note" description="Keep track of what matters" />
                <CardContent className="pt-4">
                  <Textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submitNote();
                    }}
                    placeholder="e.g. Recruiter said decisions come next week…"
                  />
                  <Button size="sm" className="mt-3 w-full" onClick={submitNote} disabled={!noteDraft.trim()}>
                    <Plus className="size-4" />
                    Add note
                  </Button>
                </CardContent>
              </Card>
              <div className="space-y-3 lg:col-span-2">
                {app.notes.length === 0 ? (
                  <Card>
                    <EmptyState
                      icon={StickyNote}
                      title="No notes yet"
                      description="Notes help you remember conversations, details and next steps."
                      className="py-10"
                    />
                  </Card>
                ) : (
                  app.notes.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      editing={editingNote?.id === note.id ? editingNote.body : null}
                      onStartEdit={() => setEditingNote({ id: note.id, body: note.body })}
                      onDraftChange={(body) => setEditingNote({ id: note.id, body })}
                      onCancelEdit={() => setEditingNote(null)}
                      onSaveEdit={saveNoteEdit}
                      onDelete={() => {
                        const undo = deleteNote(app.id, note.id);
                        toast({ title: "Note deleted", variant: "info", action: { label: "Undo", onClick: undo } });
                      }}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "contacts" && (
            <Card>
              <CardHeader
                title="Contacts"
                description="Recruiters and interviewers in this process"
                action={
                  <Button size="sm" onClick={() => setContactForm({ open: true })}>
                    <Plus className="size-4" />
                    Add contact
                  </Button>
                }
              />
              <CardContent className="pt-4">
                {app.contacts.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    title="No contacts yet"
                    description="Add recruiter contact details here so you always know who to reach."
                    className="py-8"
                    action={
                      <Button size="sm" onClick={() => setContactForm({ open: true })}>
                        <Plus className="size-4" />
                        Add contact
                      </Button>
                    }
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {app.contacts.map((contact) => (
                      <div
                        key={contact.id}
                        className="group flex items-start gap-3 rounded-xl border border-gray-200/80 bg-gray-50/50 p-4 transition hover:border-gray-300"
                      >
                        <Avatar name={contact.name} size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-gray-900">{contact.name}</p>
                          <p className="text-xs text-gray-500">{contact.role}</p>
                          <div className="mt-2 space-y-1">
                            {contact.email && (
                              <a
                                href={`mailto:${contact.email}`}
                                className="flex items-center gap-1.5 text-xs text-gray-500 transition hover:text-cobalt-700"
                              >
                                <Mail className="size-3" />
                                <span className="truncate">{contact.email}</span>
                              </a>
                            )}
                            {contact.phone && (
                              <a href={`tel:${contact.phone}`} className="flex items-center gap-1.5 text-xs text-gray-500 transition hover:text-cobalt-700">
                                <Phone className="size-3" />
                                {contact.phone}
                              </a>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-0.5">
                          <RowAction label={`Edit ${contact.name}`} onClick={() => setContactForm({ open: true, initial: contact })}>
                            <Pencil className="size-3.5" />
                          </RowAction>
                          <RowAction
                            label={`Remove ${contact.name}`}
                            danger
                            onClick={() => {
                              const undo = deleteContact(app.id, contact.id);
                              toast({ title: "Contact removed", variant: "info", action: { label: "Undo", onClick: undo } });
                            }}
                          >
                            <Trash2 className="size-3.5" />
                          </RowAction>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Forms & dialogs */}
      <ApplicationForm open={editOpen} onClose={() => setEditOpen(false)} initial={app} />
      <InterviewForm
        open={interviewForm.open}
        onClose={() => setInterviewForm({ open: false })}
        initial={interviewForm.initial}
        defaultApplicationId={app.id}
      />
      <ContactForm
        open={contactForm.open}
        onClose={() => setContactForm({ open: false })}
        applicationId={app.id}
        initial={contactForm.initial}
      />
      <ConfirmModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => {
          const undo = deleteApplication(app.id);
          const appId = app.id;
          toast({
            title: "Application deleted",
            description: `${app.company} — ${app.position}`,
            variant: "info",
            action: {
              label: "Undo",
              onClick: () => {
                undo();
                navigate(`/applications/${appId}`);
              },
            },
          });
          navigate("/applications");
        }}
        title={`Delete ${app.company}?`}
        description="This will remove the application, its interviews and follow-ups."
        note="You can undo this from the notification right after."
      />
    </div>
  );

  function markOutcome(interviewId: string, outcome: Interview["outcome"]) {
    updateInterview(interviewId, { outcome });
    const offerReject = outcome === "failed" && app!.outcome === null;
    toast({
      title: outcome === "passed" ? "Marked as passed" : outcome === "failed" ? "Marked as failed" : "Marked as pending",
      description: offerReject ? "Did this end the process?" : undefined,
      variant: outcome === "failed" ? "info" : "success",
      action: offerReject ? { label: "Mark rejected", onClick: () => setOutcome(app!.id, "rejected") } : undefined,
    });
  }
}

/* ── Local helpers ─────────────────────────────────────── */

/** Small icon button revealed on row hover (and on keyboard focus). */
function RowAction({
  label,
  danger,
  onClick,
  children,
}: {
  label: string;
  danger?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-lg text-gray-300 opacity-0 transition focus-visible:opacity-100 group-hover:opacity-100",
        danger ? "hover:bg-red-50 hover:text-red-500" : "hover:bg-gray-100 hover:text-gray-600",
      )}
    >
      {children}
    </button>
  );
}

function NoteCard({
  note,
  editing,
  onStartEdit,
  onDraftChange,
  onCancelEdit,
  onSaveEdit,
  onDelete,
}: {
  note: Note;
  /** Draft text while this note is being edited, otherwise null. */
  editing: string | null;
  onStartEdit: () => void;
  onDraftChange: (body: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onDelete: () => void;
}) {
  if (editing !== null) {
    return (
      <Card className="p-4">
        <Textarea
          value={editing}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onCancelEdit();
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) onSaveEdit();
          }}
          aria-label="Edit note"
          autoFocus
          onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
        />
        <div className="mt-2.5 flex items-center justify-end gap-2">
          <span className="mr-auto hidden text-[11.5px] text-gray-400 sm:block">⌘/Ctrl + Enter to save · Esc to cancel</span>
          <Button variant="ghost" size="sm" onClick={onCancelEdit}>
            Cancel
          </Button>
          <Button size="sm" onClick={onSaveEdit} disabled={!editing.trim()}>
            Save
          </Button>
        </div>
      </Card>
    );
  }
  return (
    <Card className="group p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-gray-700">{note.body}</p>
        <div className="flex shrink-0 gap-0.5">
          <RowAction label="Edit note" onClick={onStartEdit}>
            <Pencil className="size-3.5" />
          </RowAction>
          <RowAction label="Delete note" danger onClick={onDelete}>
            <Trash2 className="size-3.5" />
          </RowAction>
        </div>
      </div>
      <p className="mt-2 text-xs text-gray-400">
        {timeAgo(note.createdAt)}
        {note.editedAt && <span title={`Edited ${fmtDateTime(note.editedAt)}`}> · edited</span>}
      </p>
    </Card>
  );
}

function MetaCell({
  label,
  value,
  sub,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "amber" | "green";
  icon?: typeof Banknote;
}) {
  return (
    <div className="bg-surface px-5 py-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{label}</p>
      <p
        className={cn(
          "mt-1 text-[14px] font-semibold",
          tone === "amber" ? "text-amber-600" : tone === "green" ? "text-emerald-600" : "text-gray-900",
        )}
      >
        <span className="inline-flex items-center gap-1.5">
          {Icon && <Icon className="size-4 text-gray-400" />}
          {value}
        </span>
      </p>
      {sub && <p className="text-xs text-gray-400">{sub}</p>}
    </div>
  );
}

/**
 * Waiting-time indicator for the meta strip: the running wait with its
 * health recommendation while an employer response is pending, and the
 * recorded time-to-response once one arrived. Purely informational —
 * application status and outcome are never changed by waiting times.
 */
function ResponseTimeMeta({ app }: { app: Application }) {
  const summary = awaitingResponseSummary(app);

  if (summary.awaiting && summary.days !== null && summary.health) {
    const meta = RESPONSE_HEALTH[summary.health];
    return (
      <MetaCell
        label="Response time"
        value={formatWaitingLabel(summary.days)}
        sub={meta.description}
        tone={summary.health === "normal" ? undefined : "amber"}
      />
    );
  }

  if (summary.awaiting) {
    // Submitted, awaiting, but the real submission date was never recorded.
    return <MetaCell label="Response time" value="—" sub="Waiting time unknown" />;
  }

  const responseDays = timeToResponseDays(app);
  if (app.responseReceived) {
    return responseDays === null ? (
      <MetaCell label="Response time" value="—" sub="Response date not recorded" />
    ) : (
      <MetaCell
        label="Response time"
        value={`${responseDays} days`}
        sub="From submission to response"
        tone="green"
      />
    );
  }

  if (app.outcome !== null) {
    return <MetaCell label="Response time" value="—" sub="Process concluded" />;
  }
  return <MetaCell label="Response time" value="—" sub="Not submitted yet" />;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{label}</dt>
      <dd className="mt-1 text-[13.5px] font-medium text-gray-800">{value}</dd>
    </div>
  );
}

/** Imported job-advertisement details — shown only when the application was
 *  created through JSON import, and only for information that exists. */
function ImportedJobCard({ app }: { app: Application }) {
  const d = app.imported;
  if (!d) return null;

  const facts: Array<{ label: string; value: string }> = [];
  if (d.workArrangement) facts.push({ label: "Work arrangement", value: d.workArrangement });
  if (d.employmentType) facts.push({ label: "Employment type", value: d.employmentType });
  if (d.salary) facts.push({ label: "Salary", value: d.salary });
  if (d.publishedAt) facts.push({ label: "Published", value: fmtDate(d.publishedAt) });
  if (d.applicationDeadline) facts.push({ label: "Deadline", value: fmtDate(d.applicationDeadline) });

  const lists: Array<{ title: string; items: string[] }> = [];
  if (d.requirements?.length) lists.push({ title: "Requirements", items: d.requirements });
  if (d.qualifications?.length) lists.push({ title: "Qualifications", items: d.qualifications });
  if (d.languageRequirements?.length) lists.push({ title: "Language requirements", items: d.languageRequirements });

  return (
    <Card>
      <CardHeader
        title="Imported job details"
        description="Information carried over from the job advertisement"
      />
      <CardContent className="space-y-5 pt-4">
        {d.description && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Job description</p>
            <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-gray-700">{d.description}</p>
          </div>
        )}

        {facts.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            {facts.map((fact) => (
              <Detail key={fact.label} label={fact.label} value={fact.value} />
            ))}
          </dl>
        )}

        {(safeHref(app.jobUrl) || safeHref(d.canonicalUrl)) && (
          <div className="flex flex-wrap gap-2">
            {safeHref(app.jobUrl) && (
              <a href={safeHref(app.jobUrl)} target="_blank" rel="noreferrer" className="transition-opacity hover:opacity-80">
                <Chip className="text-cobalt-600">
                  <ExternalLink className="size-3.5" />
                  Original advertisement
                </Chip>
              </a>
            )}
            {safeHref(d.canonicalUrl) && (
              <a href={safeHref(d.canonicalUrl)} target="_blank" rel="noreferrer" className="transition-opacity hover:opacity-80">
                <Chip className="text-cobalt-600">
                  <ExternalLink className="size-3.5" />
                  Canonical URL
                </Chip>
              </a>
            )}
          </div>
        )}

        {lists.map((list) => (
          <ImportedStringList key={list.title} title={list.title} items={list.items} />
        ))}

        {d.notes && (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Imported notes</p>
            <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-gray-700">{d.notes}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ImportedStringList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">{title}</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-gray-700">
            <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-cobalt-300" />
            <span className="min-w-0">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OutcomeBadge({ outcome }: { outcome: Interview["outcome"] }) {
  if (outcome === "passed")
    return (
      <Badge className="bg-emerald-50 text-emerald-700">
        <CircleCheck className="size-3" />
        Passed
      </Badge>
    );
  if (outcome === "failed")
    return (
      <Badge className="bg-red-50 text-red-600">
        <CircleX className="size-3" />
        Failed
      </Badge>
    );
  return (
    <Badge className="bg-amber-50 text-amber-700">
      <Clock className="size-3" />
      Pending
    </Badge>
  );
}

function ProgressTimeline({ app }: { app: Application }) {
  const terminal = app.outcome !== null && app.outcome !== "offer" ? app.outcome : null;
  // Furthest stage genuinely reached — outcome states must not light up stages
  // the process never entered (e.g. a rejection from "awaiting response").
  const reachedOrder = app.status === "submitted" ? STAGE_META[app.stage].order : 0;
  const currentStep = terminal === null && app.status === "submitted" ? app.stage : null;

  const entryDate = (stage: Stage) => {
    if (stage === "awaiting_response") return app.submittedAt;
    const ev = app.events.find((e) => e.kind === "stage" && e.detail === stage);
    return ev?.at ?? null;
  };
  // Latest matching outcome event — an application can be concluded, re-opened and concluded again.
  const terminalDate =
    app.events
      .filter((e) => e.kind === "outcome" && e.detail === terminal)
      .reduce<string | null>((latest, e) => (latest === null || e.at > latest ? e.at : latest), null);

  return (
    <Card>
      <CardHeader
        title="Recruitment progress"
        description={terminal ? `Concluded: ${OUTCOME_META[terminal].label}` : "Journey through the pipeline"}
      />
      <CardContent className="pt-5">
        {/* Equal-width columns: a connector spanning left:50% → width:100% of a
            column runs exactly from one circle's center to the next, and the
            opaque circles (z-10) cover both endpoints. */}
        <ol className="flex items-start">
          {STAGES.map((step, i) => {
            const stepOrder = STAGE_META[step].order;
            const reached = reachedOrder >= stepOrder;
            const date = entryDate(step);
            const isCurrent = currentStep === step;
            const isLast = i === STAGES.length - 1 && !terminal;
            return (
              <li key={step} className="flex min-w-0 flex-1 flex-col items-center">
                <div className="relative flex w-full items-center justify-center">
                  {!isLast && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-1/2 h-0.5 -translate-y-1/2",
                        reachedOrder > stepOrder ? "bg-cobalt-500" : "bg-gray-200",
                      )}
                      style={{ left: "50%", width: "100%" }}
                    />
                  )}
                  <span
                    className={cn(
                      "relative z-10 grid size-7 place-items-center rounded-full border-2 text-[10px] font-bold transition-colors",
                      reached
                        ? step === "offer"
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-cobalt-500 bg-cobalt-500 text-white"
                        : "border-gray-200 bg-surface text-gray-300",
                      isCurrent && "ring-4 ring-cobalt-500/15",
                    )}
                  >
                    {reached ? <CircleCheck className="size-4" /> : i + 1}
                  </span>
                </div>
                <p className={cn("mt-2 text-center text-[12px] font-medium", reached ? "text-gray-800" : "text-gray-400")}>
                  {STAGE_META[step].label}
                </p>
                <p className="text-[11px] text-gray-400">{date ? fmtDate(date) : "—"}</p>
              </li>
            );
          })}
          {terminal && (
            <li className="flex min-w-0 flex-1 flex-col items-center">
              <div className="relative flex w-full items-center justify-center">
                <span
                  className={cn(
                    "relative z-10 grid size-7 place-items-center rounded-full border-2 text-white",
                    terminal === "rejected" ? "border-red-500 bg-red-500" : "border-gray-400 bg-gray-400",
                  )}
                >
                  <CircleX className="size-4" />
                </span>
              </div>
              <p className={cn("mt-2 text-center text-[12px] font-medium", terminal === "rejected" ? "text-red-600" : "text-gray-600")}>
                {OUTCOME_META[terminal].label}
              </p>
              <p className="text-[11px] text-gray-400">{terminalDate ? fmtDate(terminalDate) : "—"}</p>
            </li>
          )}
        </ol>
      </CardContent>
    </Card>
  );
}
