import { useId } from "react";
import { cn } from "@/lib/utils";

export function Sparkline({
  data,
  stroke = "var(--color-cobalt-500)",
  className,
}: {
  data: number[];
  stroke?: string;
  className?: string;
}) {
  const gradId = useId();
  const w = 120;
  const h = 36;
  const pad = 3;

  if (data.length < 2) return <svg className={className} viewBox={`0 0 ${w} ${h}`} />;

  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const stepX = (w - pad * 2) / (data.length - 1);
  const points = data.map((v, i) => {
    const x = pad + i * stepX;
    const y = pad + (1 - (v - min) / range) * (h - pad * 2);
    return [x, y] as const;
  });
  const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${points[points.length - 1]![0]!.toFixed(1)},${h - pad} L${pad},${h - pad} Z`;
  const last = points[points.length - 1]!;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("overflow-visible", className)} aria-hidden>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2.5" fill={stroke} stroke="var(--color-surface)" strokeWidth="1.5" />
    </svg>
  );
}
