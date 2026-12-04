import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "motion/react";
import {
  BellRing,
  CalendarDays,
  Check,
  Ellipsis,
  AlarmClock,
  Hourglass,
  Mail,
  Pencil,
  MessageSquare,
  ListTodo,
  Phone,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Menu } from "@/components/ui/Menu";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { useToast } from "@/components/ui/Toast";
import { FollowUpForm } from "@/components/applications/FollowUpForm";
import { buildFollowUpPlan, type FollowUpRecommendation, type NoActionItem } from "@/lib/followUpRecommendations";
import { usePageTitle } from "@/hooks/useHooks";
import { FOLLOW_UP_TYPES } from "@/lib/constants";
import { cn, daysFromNow, fmtDate, fmtDateShort } from "@/lib/utils";
import { snoozedDueAt } from "@/store/followUpSync";
import { useStore } from "@/store/StoreContext";
import type { FollowUp } from "@/types";

const TYPE_ICONS = {
  email: Mail,
  call: Phone,
  message: MessageSquare,
  task: ListTodo,
} as const;

export default function FollowUps() {
  usePageTitle("Follow-ups");
  const { data, addFollowUp, updateFollowUp, toggleFollowUp, deleteFollowUp } = useStore();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);
  const [formDefaults, setFormDefaults] = useState<{ applicationId?: string; dueAt?: string } | undefined>(undefined);
  const [editing, setEditing] = useState<FollowUp | null>(null);
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  // "/follow-ups?new=1" (command palette) opens the new reminder form.
  useEffect(() => {
    if (searchParams.get("new") !== "1") return;
    setFormDefaults(undefined);
    setFormOpen(true);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const plan = useMemo(() => buildFollowUpPlan(data), [data]);

  const groups = useMemo(() => {
    const open = data.followUps.filter((f) => !f.done);
    const done = data.followUps
      .filter((f) => f.done)
      .sort((a, b) => b.dueAt.localeCompare(a.dueAt))
      .slice(0, 6);
    return {
      overdue: open.filter((f) => daysFromNow(f.dueAt) < 0).sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
      today: open.filter((f) => daysFromNow(f.dueAt) === 0),
      upcoming: open.filter((f) => daysFromNow(f.dueAt) > 0).sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
      done,
    };
  }, [data.followUps]);

  const appOf = (id: string) => data.applications.find((a) => a.id === id);
  const totalOpen = groups.overdue.length + groups.today.length + groups.upcoming.length;
  const openCount = totalOpen + plan.recommendations.length;
  const overdueCount = plan.counts.overdue;

  const complete = (f: FollowUp) => {
    toggleFollowUp(f.id);
    toast({
      title: f.done ? "Follow-up reopened" : "Follow-up completed",
      variant: f.done ? "info" : "success",
    });
  };

  // Keep dashboard links (e.g. /follow-ups#overdue) landing on their section.
  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [location.hash]);

  const openForm = (defaults?: { applicationId?: string; dueAt?: string }) => {
    setFormDefaults(defaults);
    setFormOpen(true);
  };

  const recordContact = (rec: FollowUpRecommendation) => {
    const contactedAt = toNoonIso(new Date());
    const record = addFollowUp({
      applicationId: rec.applicationId,
      type: "email",
      dueAt: contactedAt,
      note: "Contacted — recommendation handled",
    });
    // The record doubles as communication history, so it is stored completed.
    toggleFollowUp(record.id);
    toast({ title: "Contact recorded", description: `${rec.company} — ${rec.position}` });
  };

  // Merged, date-sorted rows per bucket: existing follow-up records plus
  // generated recommendations for applications without an open record.
  const recordItem = (f: FollowUp) => ({
    date: f.dueAt.slice(0, 10),
    company: appOf(f.applicationId)?.company ?? "",
    node: <FollowUpRow
        key={f.id}
        f={f}
        app={appOf(f.applicationId)}
        onToggle={complete}
        onDelete={onDelete}
        onEdit={setEditing}
        onSnooze={snooze}
      />,
  });
  const recItem = (rec: FollowUpRecommendation) => ({
    date: rec.date,
    company: rec.company,
    node: (
      <RecommendationRow
        key={rec.applicationId}
        rec={rec}
        onRecordContact={() => recordContact(rec)}
        onSchedule={() => openForm({ applicationId: rec.applicationId, dueAt: rec.date })}
      />
    ),
  });
  const byDate = (
    a: { date: string; company: string },
    b: { date: string; company: string },
  ) => a.date.localeCompare(b.date) || a.company.localeCompare(b.company);
  const overdueItems = [
    ...groups.overdue.map(recordItem),
    ...plan.recommendations.filter((r) => r.timing === "overdue").map(recItem),
  ].sort(byDate);
  const todayItems = [
    ...groups.today.map(recordItem),
    ...plan.recommendations.filter((r) => r.timing === "today").map(recItem),
  ].sort(byDate);
  const upcomingItems = [
    ...groups.upcoming.map(recordItem),
    ...plan.recommendations.filter((r) => r.timing === "upcoming").map(recItem),
  ].sort(byDate);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-gray-900">Follow-ups</h1>
          <p className="mt-1 text-[13px] text-gray-500">
            {openCount === 0
              ? "You're all caught up"
              : `${openCount} open · ${overdueCount} overdue`}
          </p>
        </div>
        <Button onClick={() => openForm()}>
          <Plus className="size-4" />
          New follow-up
        </Button>
      </div>

      {data.followUps.length === 0 && plan.recommendations.length === 0 && plan.noAction.length === 0 ? (
        <Card>
          <EmptyState
            icon={BellRing}
            title="No follow-ups yet"
            description="Set reminders to check back on applications — persistent candidates get answers."
            action={
              <Button onClick={() => openForm()}>
                <Plus className="size-4" />
                Create your first follow-up
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {overdueItems.length > 0 && (
            <Section id="overdue" title="Overdue" count={overdueItems.length} tone="red">
              {overdueItems.map((item) => item.node)}
            </Section>
          )}
          {todayItems.length > 0 && (
            <Section id="due-today" title="Due today" count={todayItems.length} tone="amber">
              {todayItems.map((item) => item.node)}
            </Section>
          )}
          {upcomingItems.length > 0 && (
            <Section id="upcoming" title="Upcoming" count={upcomingItems.length}>
              {upcomingItems.map((item) => item.node)}
            </Section>
          )}
          {plan.noAction.length > 0 && (
            <Section id="no-action" title="No action currently needed" count={plan.noAction.length} muted>
              {plan.noAction.map((item) => (
                <NoActionRow key={item.applicationId} item={item} />
              ))}
            </Section>
          )}
          {groups.done.length > 0 && (
            <Section title="Completed" count={groups.done.length} muted>
              {groups.done.map((f) => (
                <FollowUpRow
        key={f.id}
        f={f}
        app={appOf(f.applicationId)}
        onToggle={complete}
        onDelete={onDelete}
        onEdit={setEditing}
        onSnooze={snooze}
      />
              ))}
            </Section>
          )}
        </>
      )}

      <FollowUpForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        defaultApplicationId={formDefaults?.applicationId}
        defaultDueAt={formDefaults?.dueAt}
      />
      <FollowUpForm open={editing !== null} onClose={() => setEditing(null)} initial={editing ?? undefined} />
    </div>
  );

  function snooze(f: FollowUp, days: number) {
    const dueAt = snoozedDueAt(f.dueAt, days);
    const previous = f.dueAt;
    updateFollowUp(f.id, { dueAt });
    toast({
      title: `Snoozed until ${fmtDate(dueAt)}`,
      description: appOf(f.applicationId)?.company,
      action: { label: "Undo", onClick: () => updateFollowUp(f.id, { dueAt: previous }) },
    });
  }

  function onDelete(f: FollowUp) {
    const undo = deleteFollowUp(f.id);
    toast({ title: "Follow-up deleted", variant: "info", action: { label: "Undo", onClick: undo } });
  }
}

function Section({
  id,
  title,
  count,
  tone,
  muted,
  children,
}: {
  id?: string;
  title: string;
  count: number;
  tone?: "red" | "amber";
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id}>
      <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wider text-gray-500">
        {title}
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
            tone === "red" ? "bg-red-50 text-red-600" : tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-500",
          )}
        >
          {count}
        </span>
      </h2>
      <Stagger className={cn("space-y-2.5", muted && "opacity-70")}>
        {children}
      </Stagger>
    </section>
  );
}

function FollowUpRow({
  f,
  app,
  onToggle,
  onDelete,
  onEdit,
  onSnooze,
}: {
  f: FollowUp;
  app: ReturnType<typeof useStore>["data"]["applications"][number] | undefined;
  onToggle: (f: FollowUp) => void;
  onDelete: (f: FollowUp) => void;
  onEdit: (f: FollowUp) => void;
  onSnooze: (f: FollowUp, days: number) => void;
}) {
  const TypeIcon = TYPE_ICONS[f.type];
  const days = daysFromNow(f.dueAt);
  const done = f.done;

  return (
    <StaggerItem>
      <Card
        className={cn(
          "flex items-center gap-3.5 p-4 transition-all",
          done && "bg-gray-50/60",
          !done && days < 0 && "border-red-200/80",
        )}
      >
        <button
          type="button"
          onClick={() => onToggle(f)}
          aria-label={done ? "Mark as not done" : "Mark as done"}
          className={cn(
            "grid size-5.5 shrink-0 place-items-center rounded-md border-2 transition-all duration-150 active:scale-90",
            done ? "border-cobalt-600 bg-cobalt-600 text-white" : "border-gray-300 hover:border-cobalt-500",
          )}
        >
          {done && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 25 }}>
              <Check className="size-3.5" strokeWidth={3} />
            </motion.span>
          )}
        </button>

        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-[10px]",
            done ? "bg-gray-100 text-gray-400" : days < 0 ? "bg-red-50 text-red-500" : "bg-amber-50 text-amber-600",
          )}
        >
          <TypeIcon className="size-4" />
        </span>

        <div className="min-w-0 flex-1">
          {app ? (
            <Link
              to={`/applications/${app.id}`}
              className="truncate text-[13.5px] font-semibold text-gray-900 transition hover:text-cobalt-700"
            >
              {app.company} — {app.position}
            </Link>
          ) : (
            <p className="text-[13.5px] font-semibold text-gray-400">Deleted application</p>
          )}
          <p className="mt-0.5 truncate text-xs text-gray-500">
            {FOLLOW_UP_TYPES.find((t) => t.value === f.type)?.label}
            {f.note && <span className="text-gray-400"> · {f.note}</span>}
          </p>
        </div>

        <span
          className={cn(
            "shrink-0 rounded-md px-2 py-1 text-[11.5px] font-semibold",
            done
              ? "bg-gray-100 text-gray-400"
              : days < 0
                ? "bg-red-50 text-red-600"
                : days === 0
                  ? "bg-amber-50 text-amber-700"
                  : "bg-gray-100 text-gray-500",
          )}
        >
          {done ? fmtDateShort(f.dueAt) : days === 0 ? "Today" : days < 0 ? `${Math.abs(days)}d late` : relativeIn(days)}
        </span>

        <Menu
          label="Follow-up actions"
          trigger={({ toggle }) => (
            <button
              type="button"
              onClick={toggle}
              aria-label="Follow-up actions"
              className="grid size-8 shrink-0 place-items-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
            >
              <Ellipsis className="size-4" />
            </button>
          )}
          items={[
            { label: done ? "Reopen" : "Mark as done", icon: <Check />, onSelect: () => onToggle(f) },
            { label: "Edit…", icon: <Pencil />, onSelect: () => onEdit(f) },
            ...(done
              ? []
              : [
                  { label: "Snooze 1 day", icon: <AlarmClock />, separatorBefore: true, onSelect: () => onSnooze(f, 1) },
                  { label: "Snooze 3 days", onSelect: () => onSnooze(f, 3) },
                  { label: "Snooze 1 week", onSelect: () => onSnooze(f, 7) },
                ]),
            { label: "Delete", icon: <Trash2 />, danger: true, separatorBefore: true, onSelect: () => onDelete(f) },
          ]}
        />
      </Card>
    </StaggerItem>
  );
}

function relativeIn(days: number) {
  if (days === 1) return "Tomorrow";
  return `In ${days}d`;
}

/** Suggested next contact, generated from real application data only. */
function RecommendationRow({
  rec,
  onRecordContact,
  onSchedule,
}: {
  rec: FollowUpRecommendation;
  onRecordContact: () => void;
  onSchedule: () => void;
}) {
  const days = daysFromNow(rec.date);
  const timingPill =
    rec.timing === "overdue"
      ? "bg-red-50 text-red-600"
      : rec.timing === "today"
        ? "bg-amber-50 text-amber-700"
        : "bg-gray-100 text-gray-500";
  const timingLabel =
    rec.timing === "overdue"
      ? `${Math.abs(days)}d late`
      : rec.timing === "today"
        ? "Today"
        : days === 1
          ? "Tomorrow"
          : `In ${days}d`;

  return (
    <StaggerItem>
      <Card className="flex items-center gap-3.5 p-4 transition-all">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-cobalt-50 text-cobalt-600">
          <Send className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            to={`/applications/${rec.applicationId}`}
            className="truncate text-[13.5px] font-semibold text-gray-900 transition hover:text-cobalt-700"
          >
            {rec.company} — {rec.position}
          </Link>
          <p className="mt-0.5 truncate text-xs text-gray-500">{rec.reason}</p>
          {rec.waitingDays !== null && (
            <p className="text-[11px] text-gray-400">
              Waiting {rec.waitingDays} {rec.waitingDays === 1 ? "day" : "days"}
            </p>
          )}
        </div>
        <span className={cn("shrink-0 rounded-md px-2 py-1 text-[11.5px] font-semibold", timingPill)}>
          {timingLabel}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button size="sm" onClick={onRecordContact}>
            <Check className="size-3.5" />
            Contacted
          </Button>
          <Button size="sm" variant="secondary" onClick={onSchedule}>
            Schedule
          </Button>
        </div>
      </Card>
    </StaggerItem>
  );
}

/** Awaiting applications with no follow-up recommendation right now, and why. */
function NoActionRow({ item }: { item: NoActionItem }) {
  const Icon = item.kind === "interview_scheduled" ? CalendarDays : Hourglass;
  return (
    <StaggerItem>
      <Card className="flex items-center gap-3.5 bg-gray-50/60 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-gray-100 text-gray-400">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <Link
            to={`/applications/${item.applicationId}`}
            className="truncate text-[13.5px] font-semibold text-gray-700 transition hover:text-cobalt-700"
          >
            {item.company} — {item.position}
          </Link>
          <p className="mt-0.5 truncate text-xs text-gray-500">{item.reason}</p>
        </div>
      </Card>
    </StaggerItem>
  );
}

/** Local-noon ISO for a date — matches the app's date storage convention. */
function toNoonIso(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return new Date(`${yyyy}-${mm}-${dd}T12:00:00`).toISOString();
}
