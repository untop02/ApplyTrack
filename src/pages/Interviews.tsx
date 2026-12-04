import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CalendarDays,
  CalendarPlus,
  CalendarCheck,
  CircleCheck,
  CircleX,
  Clock,
  Ellipsis,
  MapPin,
  Pencil,
  Phone,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Menu } from "@/components/ui/Menu";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { useToast } from "@/components/ui/Toast";
import { InterviewForm } from "@/components/applications/InterviewForm";
import { usePageTitle } from "@/hooks/useHooks";
import { INTERVIEW_MODES } from "@/lib/constants";
import { downloadInterviewIcs } from "@/lib/ics";
import { InterviewExtras } from "@/components/interviews/InterviewExtras";
import { cn, daysFromNow, fmtDate, fmtMonth, fmtTime, relativeDays } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";
import type { Interview } from "@/types";

export default function Interviews() {
  usePageTitle("Interviews");
  const { data, updateInterview, deleteInterview, setOutcome } = useStore();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  // "/interviews?new=1" (command palette) opens the scheduling form.
  useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    setFormOpen(true);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);
  const [editing, setEditing] = useState<Interview | null>(null);

  const { upcoming, awaitingOutcome, past } = useMemo(() => {
    const nowIso = new Date().toISOString();
    const sorted = data.interviews.slice().sort((a, b) => a.at.localeCompare(b.at));
    return {
      upcoming: sorted.filter((i) => i.outcome === "pending" && i.at >= nowIso),
      // Already happened but no result recorded yet — surfaced so it isn't forgotten.
      awaitingOutcome: sorted.filter((i) => i.outcome === "pending" && i.at < nowIso).reverse(),
      past: sorted.filter((i) => i.outcome !== "pending").reverse(),
    };
  }, [data.interviews]);

  const appOf = (id: string) => data.applications.find((a) => a.id === id);

  const mark = (interview: Interview, outcome: Interview["outcome"]) => {
    updateInterview(interview.id, { outcome });
    const app = appOf(interview.applicationId);
    // A failed interview usually ends the process — offer to record that too (never automatic).
    const offerReject = outcome === "failed" && app && app.outcome === null;
    toast({
      title: outcome === "passed" ? "Marked as passed" : outcome === "failed" ? "Marked as failed" : "Marked as pending",
      description: offerReject ? `Did ${app.company} end the process?` : undefined,
      variant: outcome === "failed" ? "info" : "success",
      action: offerReject
        ? {
            label: "Mark rejected",
            onClick: () => {
              setOutcome(app.id, "rejected");
              toast({ title: "Application marked as rejected", description: `${app.company} — ${app.position}`, variant: "info" });
            },
          }
        : undefined,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-gray-900">Interviews</h1>
          <p className="mt-1 text-[13px] text-gray-500">
            {upcoming.length} upcoming
            {awaitingOutcome.length > 0 && ` · ${awaitingOutcome.length} awaiting outcome`} · {past.length} completed
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <CalendarPlus className="size-4" />
          Schedule interview
        </Button>
      </div>

      {data.interviews.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarDays}
            title="No interviews scheduled"
            description="When you add interviews to your applications, they'll show up here with reminders and outcomes."
            action={
              <Button onClick={() => setFormOpen(true)}>
                <CalendarPlus className="size-4" />
                Schedule your first interview
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {/* Upcoming */}
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wider text-gray-500">
              Upcoming
              <span className="rounded-full bg-cobalt-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-cobalt-700">
                {upcoming.length}
              </span>
            </h2>
            {upcoming.length === 0 ? (
              <Card className="p-8">
                <p className="text-center text-[13px] text-gray-400">
                  Nothing on the calendar — time to send more applications.
                </p>
              </Card>
            ) : (
              <Stagger className="space-y-3">
                {upcoming.map((interview) => {
                  const app = appOf(interview.applicationId);
                  const days = daysFromNow(interview.at);
                  return (
                    <StaggerItem key={interview.id}>
                      <Card className="p-4">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        <div className="flex w-full items-center gap-4 sm:w-auto">
                          <div className="grid w-14 shrink-0 place-items-center rounded-xl border border-gray-200 bg-gray-50 py-2.5">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                              {fmtMonth(interview.at)}
                            </p>
                            <p className="text-lg font-bold tabular-nums leading-6 text-gray-900">
                              {new Date(interview.at).getDate()}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "rounded-md px-2 py-1 text-[11.5px] font-semibold sm:hidden",
                              days === 0 ? "bg-amber-50 text-amber-700" : days === 1 ? "bg-cobalt-50 text-cobalt-700" : "bg-gray-100 text-gray-500",
                            )}
                          >
                            {relativeDays(interview.at)}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge className="bg-violet-50 text-violet-700">{interview.stage}</Badge>
                            {app && (
                              <Link
                                to={`/applications/${app.id}`}
                                className="truncate text-[13.5px] font-semibold text-gray-900 transition hover:text-cobalt-700"
                              >
                                {app.company} — {app.position}
                              </Link>
                            )}
                          </div>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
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
                          <InterviewExtras interview={interview} upcoming />
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={cn(
                              "hidden rounded-md px-2 py-1 text-[11.5px] font-semibold sm:block",
                              days === 0 ? "bg-amber-50 text-amber-700" : days === 1 ? "bg-cobalt-50 text-cobalt-700" : "bg-gray-100 text-gray-500",
                            )}
                          >
                            {relativeDays(interview.at)}
                          </span>
                          <Menu
                            label="Interview actions"
                            trigger={({ toggle }) => (
                              <Button variant="ghost" size="sm" onClick={toggle} aria-label="Interview actions">
                                <Ellipsis className="size-4" />
                              </Button>
                            )}
                            items={[
                              { label: "Edit details", icon: <Pencil />, onSelect: () => setEditing(interview) },
                              { label: "Add to calendar (.ics)", icon: <CalendarCheck />, onSelect: () => downloadInterviewIcs(interview, app) },
                              { label: "Mark as passed", icon: <CircleCheck />, separatorBefore: true, onSelect: () => mark(interview, "passed") },
                              { label: "Mark as failed", icon: <CircleX />, onSelect: () => mark(interview, "failed") },
                              { label: "Delete", icon: <Trash2 />, danger: true, separatorBefore: true, onSelect: () => {
                                const undo = deleteInterview(interview.id);
                                toast({ title: "Interview removed", variant: "info", action: { label: "Undo", onClick: undo } });
                              } },
                            ]}
                          />
                        </div>
                      </div>
                      </Card>
                    </StaggerItem>
                  );
                })}
              </Stagger>
            )}
          </section>

          {/* Awaiting outcome */}
          {awaitingOutcome.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wider text-gray-500">
                Awaiting outcome
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-amber-700">
                  {awaitingOutcome.length}
                </span>
              </h2>
              <Card className="divide-y divide-gray-100 border-amber-200/80">
                {awaitingOutcome.map((interview) => {
                  const app = appOf(interview.applicationId);
                  return (
                    <div key={interview.id} className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                      <div className="flex min-w-0 flex-1 items-center gap-4">
                        <p className="w-24 shrink-0 text-xs font-medium text-gray-500">{fmtDate(interview.at)}</p>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-gray-800">{interview.stage}</p>
                          {app && (
                            <Link to={`/applications/${app.id}`} className="truncate text-xs text-gray-400 transition hover:text-cobalt-700">
                              {app.company} — {app.position}
                            </Link>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="mr-1 text-xs text-gray-400">How did it go?</span>
                        <Button size="sm" variant="secondary" onClick={() => mark(interview, "passed")}>
                          <CircleCheck className="size-4 text-emerald-600" />
                          Passed
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => mark(interview, "failed")}>
                          <CircleX className="size-4 text-red-500" />
                          Didn't pass
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </Card>
            </section>
          )}

          {/* Past */}
          {past.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wider text-gray-500">
                Past
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-gray-500">
                  {past.length}
                </span>
              </h2>
              <Card className="divide-y divide-gray-100">
                {past.map((interview) => {
                  const app = appOf(interview.applicationId);
                  return (
                    <div key={interview.id} className="flex items-center gap-4 px-5 py-3.5">
                      <p className="w-24 shrink-0 text-xs font-medium text-gray-500">{fmtDate(interview.at)}</p>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-gray-800">{interview.stage}</p>
                        {app && (
                          <Link to={`/applications/${app.id}`} className="truncate text-xs text-gray-400 transition hover:text-cobalt-700">
                            {app.company}
                          </Link>
                        )}
                      </div>
                      {interview.outcome === "passed" ? (
                        <Badge className="bg-emerald-50 text-emerald-700">
                          <CircleCheck className="size-3" />
                          Passed
                        </Badge>
                      ) : interview.outcome === "failed" ? (
                        <Badge className="bg-red-50 text-red-600">
                          <CircleX className="size-3" />
                          Failed
                        </Badge>
                      ) : (
                        <Badge className="bg-amber-50 text-amber-700">
                          <Clock className="size-3" />
                          Pending
                        </Badge>
                      )}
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
                          { label: "Edit details", icon: <Pencil />, onSelect: () => setEditing(interview) },
                          { label: "Mark as passed", icon: <CircleCheck />, separatorBefore: true, onSelect: () => mark(interview, "passed") },
                          { label: "Mark as failed", icon: <CircleX />, onSelect: () => mark(interview, "failed") },
                          { label: "Mark as pending", onSelect: () => mark(interview, "pending") },
                          { label: "Delete", icon: <Trash2 />, danger: true, separatorBefore: true, onSelect: () => {
                            const undo = deleteInterview(interview.id);
                            toast({ title: "Interview removed", variant: "info", action: { label: "Undo", onClick: undo } });
                          } },
                        ]}
                      />
                    </div>
                  );
                })}
              </Card>
            </section>
          )}
        </>
      )}

      <InterviewForm open={formOpen} onClose={() => setFormOpen(false)} />
      <InterviewForm open={editing !== null} onClose={() => setEditing(null)} initial={editing ?? undefined} />
    </div>
  );
}
