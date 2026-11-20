import type { HTMLAttributes, ReactNode } from "react";
import { STATE_META, currentState } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Application } from "@/types";

export function Badge({ className, children, ...rest }: HTMLAttributes<HTMLSpanElement> & { children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium",
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}

/** Badge reflecting the application's current state (stage or outcome). */
export function AppStateBadge({
  app,
  size = "md",
  className,
}: {
  app: Application;
  size?: "sm" | "md";
  className?: string;
}) {
  const meta = STATE_META[currentState(app)];
  return (
    <Badge className={cn(meta.badge, size === "sm" && "px-1.5 py-0 text-[11px]", className)}>
      <span className={cn("size-1.5 shrink-0 rounded-full", meta.dot)} />
      {meta.label}
    </Badge>
  );
}

export function Chip({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-surface px-2 py-1 text-xs font-medium text-gray-600",
        className,
      )}
    >
      {children}
    </span>
  );
}
