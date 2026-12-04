import { motion } from "motion/react";
import { ArrowRight, CircleSlash, FileDown, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Menu } from "@/components/ui/Menu";
import { OUTCOMES, OUTCOME_META, STAGES, STAGE_META } from "@/lib/constants";
import type { Outcome, Stage } from "@/types";

/**
 * Sticky toolbar shown while table rows are selected. Every action applies
 * to all selected applications through the normal store operations, so each
 * one still gets its own timeline event.
 */
export function BulkActionBar({
  count,
  onStage,
  onOutcome,
  onExport,
  onDelete,
  onClear,
}: {
  count: number;
  onStage: (stage: Stage) => void;
  onOutcome: (outcome: Exclude<Outcome, "offer">) => void;
  onExport: () => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.18 }}
      role="toolbar"
      aria-label="Bulk actions"
      className="sticky top-16 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-cobalt-200/80 bg-cobalt-50/95 px-3 py-2 shadow-sm backdrop-blur"
    >
      <span className="mr-1 px-1 text-[13px] font-semibold text-cobalt-800">
        {count} selected
      </span>
      <Menu
        label="Move selected to stage"
        align="start"
        width="w-52"
        trigger={({ toggle }) => (
          <Button variant="secondary" size="sm" onClick={toggle}>
            <ArrowRight className="size-4" />
            Move to…
          </Button>
        )}
        items={STAGES.map((s: Stage) => ({ label: STAGE_META[s].label, dot: STAGE_META[s].dot, onSelect: () => onStage(s) }))}
      />
      <Menu
        label="Conclude selected"
        align="start"
        width="w-52"
        trigger={({ toggle }) => (
          <Button variant="secondary" size="sm" onClick={toggle}>
            <CircleSlash className="size-4" />
            Conclude…
          </Button>
        )}
        items={OUTCOMES.map((o) => ({ label: OUTCOME_META[o].label, dot: OUTCOME_META[o].dot, onSelect: () => onOutcome(o) }))}
      />
      <Button variant="secondary" size="sm" onClick={onExport}>
        <FileDown className="size-4" />
        Export CSV
      </Button>
      <Button variant="secondary" size="sm" onClick={onDelete} className="text-red-600 hover:text-red-700">
        <Trash2 className="size-4" />
        Delete
      </Button>
      <Button variant="ghost" size="sm" onClick={onClear} className="ml-auto" aria-label="Clear selection">
        <X className="size-4" />
        <span className="hidden sm:inline">Clear</span>
      </Button>
    </motion.div>
  );
}
