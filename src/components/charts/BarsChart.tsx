import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "@/components/charts/ChartTooltip";

export function BarsChart({
  data,
  xKey,
  valueKey,
  name,
  color = "var(--color-cobalt-500)",
  height = 240,
  valueFormatter,
  horizontal = false,
}: {
  data: Array<Record<string, unknown>>;
  xKey: string;
  valueKey: string;
  name: string;
  color?: string;
  height?: number;
  valueFormatter?: (v: number) => string;
  horizontal?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid
          vertical={horizontal}
          horizontal={!horizontal}
          stroke="var(--color-gray-200)"
          strokeDasharray="4 8"
        />
        {horizontal ? (
          <>
            <XAxis
              type="number"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--color-gray-500)", fontSize: 11.5 }}
              allowDecimals={false}
            />
            <YAxis
              type="category"
              dataKey={xKey}
              width={104}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--color-gray-600)", fontSize: 12 }}
              tickMargin={6}
            />
          </>
        ) : (
          <>
            <XAxis
              dataKey={xKey}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--color-gray-500)", fontSize: 11.5 }}
              tickMargin={10}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={30}
              tick={{ fill: "var(--color-gray-500)", fontSize: 11.5 }}
              allowDecimals={false}
            />
          </>
        )}
        <RTooltip
          cursor={{ fill: "var(--color-gray-100)" }}
          content={<ChartTooltip formatter={valueFormatter ? (v) => valueFormatter(Number(v)) : undefined} />}
        />
        <Bar
          dataKey={valueKey}
          name={name}
          fill={color}
          radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]}
          maxBarSize={horizontal ? 22 : 34}
          animationDuration={800}
          animationEasing="ease-out"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
