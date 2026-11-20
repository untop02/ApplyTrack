import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export interface SegmentOption {
  value: string;
  label?: string;
  icon?: ReactNode;
  "aria-label"?: string;
}

export function SegmentedControl({
  options,
  value,
  onChange,
  layoutId = "segmented-active",
  className,
}: {
  options: SegmentOption[];
  value: string;
  onChange: (value: string) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn("inline-flex items-center gap-0.5 rounded-[11px] border border-gray-200/70 bg-gray-100 p-1", className)}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={active}
            aria-label={opt["aria-label"] ?? opt.label}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative flex h-7 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors",
              active ? "text-gray-900" : "text-gray-500 hover:text-gray-800",
              !opt.label && "w-8 px-0",
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-lg bg-surface shadow-sm ring-1 ring-gray-200/60"
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {opt.icon && <span className="[&_svg]:size-4">{opt.icon}</span>}
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
