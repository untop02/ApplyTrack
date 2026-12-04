import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { AnimatePresence, motion } from "motion/react";
import { DEADLINE_BADGE, deadlineInfo } from "@/lib/deadlines";
import { Archive, Banknote, CalendarClock, Ellipsis } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { AppActionMenu } from "@/components/applications/AppActionMenu";
import { KANBAN_CONCLUDED, KANBAN_TRACKED, STAGES, STAGE_META, TRACKED_META, kanbanColumn as columnOf } from "@/lib/constants";
import { cn, daysFromNow, formatSalary, relativeDays } from "@/lib/utils";
import type { Application, Stage } from "@/types";

const TRACKED_ID = KANBAN_TRACKED;
const CONCLUDED_ID = KANBAN_CONCLUDED;

export function KanbanBoard({
  apps,
  onMove,
  onEdit,
  onDelete,
  onRecordDate,
}: {
  apps: Application[];
  onMove: (app: Application, stage: Stage) => void;
  onEdit: (app: Application) => void;
  onDelete: (app: Application) => void;
  onRecordDate: (app: Application) => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeApp = apps.find((a) => a.id === activeId) ?? null;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const over = e.over?.id;
    if (!over) return;
    const app = apps.find((a) => a.id === e.active.id);
    if (!app) return;
    const target = String(over) as Stage;
    if (!STAGES.includes(target)) return;
    // Dropping a concluded card (even on its own stage) re-opens it there;
    // an active card only moves when the column actually changes.
    const inColumn = columnOf(app);
    if (target !== inColumn) onMove(app, target);
  };

  const concluded = apps.filter((a) => columnOf(a) === CONCLUDED_ID);

  return (
    <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
      <div className="-mx-1 flex gap-3.5 overflow-x-auto px-1 pb-3">
        <KanbanColumn
          columnId={TRACKED_ID}
          label={TRACKED_META.label}
          dot={TRACKED_META.dot}
          droppable={false}
          apps={apps.filter((a) => columnOf(a) === TRACKED_ID)}
          onEdit={onEdit}
          onDelete={onDelete}
          onRecordDate={onRecordDate}
        />
        {STAGES.map((stage) => (
          <KanbanColumn
            key={stage}
            columnId={stage}
            label={STAGE_META[stage].label}
            dot={STAGE_META[stage].dot}
            droppable
            apps={apps.filter((a) => columnOf(a) === stage)}
            onEdit={onEdit}
            onDelete={onDelete}
            onRecordDate={onRecordDate}
          />
        ))}
        <KanbanColumn
          columnId={CONCLUDED_ID}
          label="Concluded"
          dot="bg-gray-400"
          droppable={false}
          concluded
          apps={concluded}
          onEdit={onEdit}
          onDelete={onDelete}
          onRecordDate={onRecordDate}
        />
      </div>
      <DragOverlay dropAnimation={{ duration: 220, easing: "cubic-bezier(0.22,1,0.36,1)" }}>
        {activeApp && (
          <div className="rotate-1 scale-[1.03] opacity-95">
            <KanbanCard app={activeApp} overlay onEdit={onEdit} onDelete={onDelete} onRecordDate={onRecordDate} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function KanbanColumn({
  columnId,
  label,
  dot,
  apps,
  droppable,
  concluded,
  onEdit,
  onDelete,
  onRecordDate,
}: {
  columnId: string;
  label: string;
  dot: string;
  apps: Application[];
  droppable: boolean;
  concluded?: boolean;
  onEdit: (app: Application) => void;
  onDelete: (app: Application) => void;
  onRecordDate: (app: Application) => void;
}) {
  const { isOver, setNodeRef } = useDroppable({ id: columnId, disabled: !droppable });

  return (
    <section
      ref={setNodeRef}
      className={cn(
        "flex w-[290px] shrink-0 flex-col rounded-2xl border bg-gray-100/70 transition-all duration-200",
        isOver ? "border-cobalt-300 bg-cobalt-50/80 ring-2 ring-cobalt-500/20" : "border-transparent",
      )}
      aria-label={`${label} column`}
    >
      <header className="flex items-center gap-2 px-3.5 pb-2 pt-3.5">
        <span className={cn("size-2 rounded-full", dot)} />
        <h3 className="text-[13px] font-semibold text-gray-700">{label}</h3>
        <span className="ml-auto rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-gray-500 shadow-xs">
          {apps.length}
        </span>
      </header>
      <div className="flex min-h-28 flex-1 flex-col gap-2.5 px-2 pb-2">
        <AnimatePresence initial={false}>
          {apps.map((app) => (
            <motion.div
              key={app.id}
              layout
              initial={{ opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <KanbanCard app={app} concluded={concluded} onEdit={onEdit} onDelete={onDelete} onRecordDate={onRecordDate} />
            </motion.div>
          ))}
        </AnimatePresence>
        {apps.length === 0 && (
          <div className="grid min-h-24 place-items-center rounded-xl border border-dashed border-gray-300/70 text-[12px] text-gray-400">
            {droppable ? "Drop cards here" : "Nothing here"}
          </div>
        )}
      </div>
    </section>
  );
}

function KanbanCard({
  app,
  overlay,
  concluded,
  onEdit,
  onDelete,
  onRecordDate,
}: {
  app: Application;
  overlay?: boolean;
  concluded?: boolean;
  onEdit: (app: Application) => void;
  onDelete: (app: Application) => void;
  onRecordDate: (app: Application) => void;
}) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: app.id,
    disabled: Boolean(overlay) || Boolean(concluded),
  });
  const salary = formatSalary(app.salaryMin, app.salaryMax, app.currency);
  const followUpDays = app.nextFollowUp ? daysFromNow(app.nextFollowUp) : null;
  const deadline = deadlineInfo(app);

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => !overlay && navigate(`/applications/${app.id}`)}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn(
        "group cursor-grab touch-none rounded-xl border border-gray-200/80 bg-surface p-3.5 shadow-xs transition-shadow active:cursor-grabbing",
        !overlay && "hover:border-gray-300 hover:shadow-sm",
        isDragging && "opacity-30 ring-2 ring-cobalt-500/25",
        overlay && "cursor-grabbing shadow-xl",
        concluded && "cursor-default opacity-80",
      )}
      role="button"
      tabIndex={0}
      aria-label={`${app.company} — ${app.position}`}
    >
      <div className="flex items-start gap-2.5">
        <Avatar name={app.company} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-gray-900">{app.company}</p>
          <p className="truncate text-xs text-gray-500">{app.position}</p>
        </div>
        <div onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
          <AppActionMenu
            app={app}
            onEdit={onEdit}
            onDelete={onDelete}
            onRecordDate={onRecordDate}
            width="w-52"
            trigger={({ toggle }) => (
              <button
                type="button"
                onClick={toggle}
                aria-label={`Actions for ${app.company}`}
                className="-mr-1.5 -mt-1 grid size-7 place-items-center rounded-lg text-gray-300 opacity-0 transition hover:bg-gray-100 hover:text-gray-600 focus-visible:opacity-100 group-hover:opacity-100"
              >
                <Ellipsis className="size-4" />
              </button>
            )}
          />
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2.5 text-[11.5px] font-medium text-gray-500">
        {salary && (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Banknote className="size-3.5 text-gray-400" />
            {salary}
          </span>
        )}
        {app.status !== "submitted" ? (
          deadline ? (
            <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5", DEADLINE_BADGE[deadline.tone])}>
              <CalendarClock className="size-3.5" />
              {deadline.label}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-gray-400">
              <CalendarClock className="size-3.5" />
              Not sent yet
            </span>
          )
        ) : app.submittedAt ? (
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="size-3.5 text-gray-400" />
            {relativeDays(app.submittedAt)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-amber-600">
            <CalendarClock className="size-3.5" />
            No date yet
          </span>
        )}
        {followUpDays !== null && followUpDays <= 0 && (
          <span className="ml-auto size-2 rounded-full bg-amber-400" aria-label="Follow-up due" />
        )}
        {concluded && <Archive className="ml-auto size-3.5 text-gray-300" />}
      </div>
    </div>
  );
}
