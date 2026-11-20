import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RTooltip } from "recharts";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { cn } from "@/lib/utils";

export interface DonutDatum {
  name: string;
  value: number;
  color: string;
}

export function StatusDonut({
  data,
  centerLabel = "Total",
  height = 210,
  legend = true,
  className,
}: {
  data: DonutDatum[];
  centerLabel?: string;
  height?: number;
  legend?: boolean;
  className?: string;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className={className}>
      <div className="relative" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="71%"
              outerRadius="98%"
              paddingAngle={data.length > 1 ? 2.5 : 0}
              cornerRadius={5}
              stroke="none"
              animationDuration={800}
              animationEasing="ease-out"
            >
              {data.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Pie>
            <RTooltip content={<ChartTooltip formatter={(v) => `${v}`} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <div className="text-[26px] font-semibold leading-7 tracking-tight text-gray-900">
              <AnimatedNumber value={total} />
            </div>
            <div className="mt-0.5 text-[11.5px] font-medium uppercase tracking-wider text-gray-400">{centerLabel}</div>
          </div>
        </div>
      </div>
      {legend && (
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
          {data.map((d) => (
            <div key={d.name} className="flex items-center gap-2 text-xs">
              <span className="size-2 shrink-0 rounded-full" style={{ background: d.color }} />
              <span className="truncate text-gray-600">{d.name}</span>
              <span className="ml-auto font-semibold tabular-nums text-gray-900">{d.value}</span>
              <span className={cn("w-9 text-right tabular-nums text-gray-400")}>
                {total > 0 ? `${Math.round((d.value / total) * 100)}%` : "0%"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
