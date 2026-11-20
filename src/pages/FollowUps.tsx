import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { BellRing, Check, Ellipsis, Phone, Mail, MessageSquare, ListTodo, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Menu } from "@/components/ui/Menu";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { useToast } from "@/components/ui/Toast";
import { FollowUpForm } from "@/components/applications/FollowUpForm";
import { usePageTitle } from "@/hooks/useHooks";
import { FOLLOW_UP_TYPES } from "@/lib/constants";
import { cn, daysFromNow, fmtDateShort } from "@/lib/utils";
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
  const { data, toggleFollowUp, deleteFollowUp } = useStore();
  const { toast } = useToast();
  const [formOpen, setFormOpen] = useState(false);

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

  const complete = (f: FollowUp) => {
    toggleFollowUp(f.id);
    toast({
      title: f.done ? "Follow-up reopened" : "Follow-up completed",
      variant: f.done ? "info" : "success",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-gray-900">Follow-ups</h1>
          <p className="mt-1 text-[13px] text-gray-500">
            {totalOpen === 0
              ? "You're all caught up"
              : `${totalOpen} open · ${groups.overdue.length} overdue`}
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)}>
          <Plus className="size-4" />
          New follow-up
        </Button>
      </div>

      {data.followUps.length === 0 ? (
        <Card>
          <EmptyState
            icon={BellRing}
            title="No follow-ups yet"
            description="Set reminders to check back on applications — persistent candidates get answers."
            action={
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="size-4" />
                Create your first follow-up
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {groups.overdue.length > 0 && (
            <Section title="Overdue" count={groups.overdue.length} tone="red">
              {groups.overdue.map((f) => (
                <FollowUpRow key={f.id} f={f} app={appOf(f.applicationId)} onToggle={complete} onDelete={onDelete} />
              ))}
            </Section>
          )}
          {groups.today.length > 0 && (
            <Section title="Today" count={groups.today.length} tone="amber">
              {groups.today.map((f) => (
                <FollowUpRow key={f.id} f={f} app={appOf(f.applicationId)} onToggle={complete} onDelete={onDelete} />
              ))}
            </Section>
          )}
          {groups.upcoming.length > 0 && (
            <Section title="Upcoming" count={groups.upcoming.length}>
              {groups.upcoming.map((f) => (
                <FollowUpRow key={f.id} f={f} app={appOf(f.applicationId)} onToggle={complete} onDelete={onDelete} />
              ))}
            </Section>
          )}
          {groups.done.length > 0 && (
            <Section title="Completed" count={groups.done.length} muted>
              {groups.done.map((f) => (
                <FollowUpRow key={f.id} f={f} app={appOf(f.applicationId)} onToggle={complete} onDelete={onDelete} />
              ))}
            </Section>
          )}
        </>
      )}

      <FollowUpForm open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );

  function onDelete(f: FollowUp) {
    deleteFollowUp(f.id);
    toast({ title: "Follow-up deleted", variant: "info" });
  }
}

function Section({
  title,
  count,
  tone,
  muted,
  children,
}: {
  title: string;
  count: number;
  tone?: "red" | "amber";
  muted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section>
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
}: {
  f: FollowUp;
  app: ReturnType<typeof useStore>["data"]["applications"][number] | undefined;
  onToggle: (f: FollowUp) => void;
  onDelete: (f: FollowUp) => void;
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
            { label: done ? "Reopen" : "Mark as done", onSelect: () => onToggle(f) },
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
