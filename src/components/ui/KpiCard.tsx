import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { Sparkline } from "@/components/ui/Sparkline";
import { Skeleton } from "@/components/ui/Skeleton";
import { Card } from "@/components/ui/Card";
import { cn, formatPercent } from "@/lib/utils";

export interface KpiCardProps {
  label: string;
  value: number;
  format?: (n: number) => string;
  delta?: number | null;
  deltaUnit?: "percent" | "points";
  deltaGoodWhenUp?: boolean;
  hint?: string;
  icon: LucideIcon;
  iconTint?: string;
  spark?: number[];
  loading?: boolean;
}

export function KpiCard({
  label,
  value,
  format = (n) => String(Math.round(n)),
  delta = null,
  deltaUnit = "percent",
  deltaGoodWhenUp = true,
  hint,
  icon: Icon,
  iconTint = "bg-cobalt-50 text-cobalt-600",
  spark,
  loading,
}: KpiCardProps) {
  if (loading) {
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <Skeleton className="size-9 rounded-[10px]" />
          <Skeleton className="h-3 w-16" />
        </div>
        <Skeleton className="mt-4 h-8 w-24" />
        <Skeleton className="mt-2.5 h-3 w-20" />
      </Card>
    );
  }

  const up = (delta ?? 0) > 0;
  const good = delta === null ? null : deltaGoodWhenUp ? up : !up;
  const deltaText =
    delta === null
      ? null
      : deltaUnit === "percent"
        ? `${Math.abs(delta).toFixed(Math.abs(delta) < 10 ? 1 : 0)}%`
        : `${Math.abs(delta).toFixed(1)} pts`;

  return (
    <Card interactive className="group p-5">
      <div className="flex items-center justify-between">
        <span className={cn("grid size-9 place-items-center rounded-[10px]", iconTint)}>
          <Icon className="size-[18px]" strokeWidth={1.9} />
        </span>
        {spark && spark.length > 1 && (
          <Sparkline data={spark} className="h-8 w-20 opacity-80 transition-opacity group-hover:opacity-100" />
        )}
      </div>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="text-[28px] font-semibold leading-8 tracking-tight text-gray-900">
          <AnimatedNumber value={value} format={format} />
        </span>
        {deltaText && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
              good === null ? "bg-gray-100 text-gray-500" : good ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600",
            )}
          >
            {up ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
            {deltaText}
          </span>
        )}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <p className="text-[13px] font-medium text-gray-600">{label}</p>
        {hint && <p className="truncate text-xs text-gray-400">{hint}</p>}
      </div>
    </Card>
  );
}

export function percentFormat(n: number) {
  return formatPercent(n, Number.isInteger(n) ? 0 : 1);
}
