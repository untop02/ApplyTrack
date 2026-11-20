import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto flex max-w-sm flex-col items-center px-6 py-14 text-center", className)}>
      <div className="relative">
        <div className="grid size-16 place-items-center rounded-2xl border border-gray-200/80 bg-gray-100 shadow-xs">
          <Icon className="size-7 text-gray-400" strokeWidth={1.75} />
        </div>
        <span className="absolute -right-2 -top-1.5 size-3 rounded-full bg-cobalt-200" />
        <span className="absolute -bottom-1 -left-2.5 size-2 rounded-full bg-amber-200" />
        <span className="absolute -right-4 bottom-2 size-1.5 rounded-full bg-emerald-200" />
      </div>
      <h3 className="mt-5 text-[15px] font-semibold tracking-tight text-gray-900">{title}</h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-gray-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
