import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { EASE } from "@/components/ui/motion";

export interface FunnelStage {
  id: string;
  label: string;
  count: number;
  color: string;
}

export function FunnelChart({
  stages,
  onStageClick,
  className,
}: {
  stages: FunnelStage[];
  onStageClick?: (id: string) => void;
  className?: string;
}) {
  const max = Math.max(...stages.map((s) => s.count), 1);
  const first = stages[0]?.count ?? 0;

  return (
    <div className={cn("space-y-1", className)}>
      {stages.map((stage, i) => {
        const pct = Math.max((stage.count / max) * 100, stage.count > 0 ? 6 : 2);
        const conv = first > 0 ? Math.round((stage.count / first) * 100) : 0;
        const clickable = Boolean(onStageClick);
        return (
          <button
            key={stage.id}
            type="button"
            disabled={!clickable}
            onClick={() => onStageClick?.(stage.id)}
            className={cn(
              "group grid w-full grid-cols-[86px_1fr_auto] items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors",
              clickable && "hover:bg-gray-50",
            )}
          >
            <span className="flex items-center gap-1 text-[13px] font-medium text-gray-600 transition-colors group-hover:text-gray-900">
              {stage.label}
              {clickable && <ChevronRight className="size-3 opacity-0 transition-opacity group-hover:opacity-60" />}
            </span>
            <span className="relative h-7 overflow-hidden rounded-lg bg-gray-100">
              <motion.span
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.7, delay: 0.08 * i, ease: EASE }}
                className="absolute inset-y-0 left-0 rounded-lg"
                style={{ background: stage.color }}
              />
            </span>
            <span className="text-right">
              <span className="block text-[13px] font-semibold tabular-nums text-gray-900">{stage.count}</span>
              <span className="block text-[11px] tabular-nums text-gray-400">{`${conv}%`}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
