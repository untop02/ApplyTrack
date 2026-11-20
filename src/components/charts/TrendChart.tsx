import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "@/components/charts/ChartTooltip";

export interface TrendSeries {
  key: string;
  name: string;
  color: string;
}

export function TrendChart({
  data,
  series,
  xKey = "label",
  height = 260,
  valueFormatter,
}: {
  data: Array<Record<string, unknown>>;
  series: TrendSeries[];
  xKey?: string;
  height?: number;
  valueFormatter?: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.2} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.01} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--color-gray-200)" strokeDasharray="4 8" />
        <XAxis
          dataKey={xKey}
          tickLine={false}
          axisLine={false}
          tick={{ fill: "var(--color-gray-500)", fontSize: 11.5 }}
          tickMargin={10}
          minTickGap={28}
          interval="preserveStartEnd"
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={30}
          tick={{ fill: "var(--color-gray-500)", fontSize: 11.5 }}
          allowDecimals={false}
        />
        <RTooltip
          cursor={{ stroke: "var(--color-gray-300)", strokeDasharray: "4 4" }}
          content={<ChartTooltip formatter={valueFormatter ? (v) => valueFormatter(Number(v)) : undefined} />}
        />
        {series.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stroke={s.color}
            strokeWidth={2}
            fill={`url(#grad-${s.key})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-surface)", fill: s.color }}
            animationDuration={800}
            animationEasing="ease-out"
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
