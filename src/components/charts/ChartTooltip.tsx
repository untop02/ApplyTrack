import { cn } from "@/lib/utils";

export interface TooltipRow {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
}

export function ChartTooltip({
  active,
  payload,
  label,
  formatter,
  className,
}: {
  active?: boolean;
  payload?: TooltipRow[];
  label?: string;
  formatter?: (value: number | string, row: TooltipRow) => string;
  className?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      className={cn(
        "min-w-36 rounded-xl border border-gray-200/80 bg-surface px-3.5 py-3 shadow-lg",
        className,
      )}
    >
      {label !== undefined && (
        <p className="mb-1.5 text-[12.5px] font-semibold tracking-tight text-gray-900">{label}</p>
      )}
      <div className="space-y-1">
        {payload.map((row, i) => (
          <div key={row.dataKey ?? i} className="flex items-center gap-2 text-xs">
            <span className="size-2 shrink-0 rounded-full" style={{ background: row.color ?? "var(--color-gray-300)" }} />
            <span className="text-gray-500">{row.name}</span>
            <span className="ml-auto font-semibold tabular-nums text-gray-900">
              {formatter ? formatter(row.value ?? 0, row) : row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
