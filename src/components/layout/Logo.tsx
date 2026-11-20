import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--color-cobalt-600)" />
      <rect x="7" y="17" width="4.5" height="8" rx="2.25" fill="#fff" opacity=".5" />
      <rect x="13.75" y="13" width="4.5" height="12" rx="2.25" fill="#fff" opacity=".75" />
      <rect x="20.5" y="8" width="4.5" height="17" rx="2.25" fill="#fff" />
    </svg>
  );
}

export function Logo({ collapsed = false, className }: { collapsed?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      {!collapsed && (
        <span className="text-[15px] font-semibold tracking-tight text-white">
          Apply<span className="text-cobalt-300">Track</span>
        </span>
      )}
    </span>
  );
}
