import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-10.5 shrink-0 items-center rounded-full border transition-colors duration-200",
        checked ? "border-cobalt-600 bg-cobalt-600" : "border-gray-300 bg-gray-200",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className={cn(
          "absolute top-1/2 size-4.5 -translate-y-1/2 rounded-full bg-white shadow-sm",
          checked ? "right-0.5" : "left-0.5",
        )}
      />
    </button>
  );
}
