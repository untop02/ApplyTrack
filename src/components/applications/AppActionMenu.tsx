import type { ReactNode } from "react";
import { CalendarClock, CircleCheck, Ellipsis, Pencil, Trash2, Undo2 } from "lucide-react";
import { Menu } from "@/components/ui/Menu";
import { useToast } from "@/components/ui/Toast";
import { OUTCOME_META, STAGE_META, currentState } from "@/lib/constants";
import { useStore } from "@/store/StoreContext";
import type { Application, Outcome, Stage } from "@/types";

/**
 * Shared quick-action menu so updating an application after an email takes
 * one click: record the submission date, move the stage, mark the outcome
 * or flag that a response arrived.
 */
export function AppActionMenu({
  app,
  onEdit,
  onDelete,
  onRecordDate,
  trigger,
  width,
}: {
  app: Application;
  onEdit?: (app: Application) => void;
  onDelete?: (app: Application) => void;
  onRecordDate?: (app: Application) => void;
  trigger?: (props: { toggle: () => void }) => ReactNode;
  width?: string;
}) {
  const { setStage, setOutcome, setResponseReceived } = useStore();
  const { toast } = useToast();
  const state = currentState(app);

  const move = (stage: Stage) => {
    setStage(app.id, stage);
    toast({ title: `Moved to ${STAGE_META[stage].label}`, description: `${app.company} — ${app.position}` });
  };

  const conclude = (outcome: Outcome | null) => {
    setOutcome(app.id, outcome);
    toast({
      title: outcome ? `Marked as ${OUTCOME_META[outcome].label.toLowerCase()}` : "Outcome cleared",
      description: `${app.company} — ${app.position}`,
      variant: outcome === "rejected" || outcome === "no_response" ? "info" : "success",
    });
  };

  const items = [
    ...(onRecordDate
      ? [
          {
            label: app.submittedAt ? "Edit submission date…" : "Record submission date…",
            icon: <CalendarClock />,
            onSelect: () => onRecordDate(app),
          },
        ]
      : []),
    {
      label: app.responseReceived ? "Mark as awaiting response" : "Mark response received",
      icon: <CircleCheck />,
      onSelect: () => {
        setResponseReceived(app.id, !app.responseReceived);
        toast({
          title: app.responseReceived ? "Marked as awaiting response" : "Response received",
          description: `${app.company} — ${app.position}`,
        });
      },
    },
    ...(["awaiting_response", "screening", "interview", "offer"] as Stage[]).map((stage) => ({
      label: STAGE_META[stage].label,
      dot: STAGE_META[stage].dot,
      disabled: !app.outcome && state === stage,
      separatorBefore: stage === "awaiting_response",
      onSelect: () => move(stage),
    })),
    ...(["rejected", "withdrawn", "no_response"] as const).map((outcome, i) => ({
      label: OUTCOME_META[outcome].label,
      dot: OUTCOME_META[outcome].dot,
      disabled: state === outcome,
      separatorBefore: i === 0,
      onSelect: () => conclude(outcome),
    })),
    ...(app.outcome
      ? [
          {
            label: "Re-open application",
            icon: <Undo2 />,
            separatorBefore: true,
            onSelect: () => conclude(null),
          },
        ]
      : []),
    ...(onEdit ? [{ label: "Edit details", icon: <Pencil />, separatorBefore: true, onSelect: () => onEdit(app) }] : []),
    ...(onDelete ? [{ label: "Delete", icon: <Trash2 />, danger: true, onSelect: () => onDelete(app) }] : []),
  ];

  if (trigger) {
    return <Menu label={`Actions for ${app.company}`} items={items} width={width} trigger={({ toggle }) => trigger({ toggle })} />;
  }

  return (
    <Menu
      label={`Actions for ${app.company}`}
      items={items}
      width={width}
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label={`Actions for ${app.company}`}
          className="grid size-8 place-items-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
        >
          <Ellipsis className="size-4" />
        </button>
      )}
    />
  );
}
