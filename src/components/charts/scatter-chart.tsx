"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useHoverTip } from "./hover-tip";
import { useWidth } from "./use-width";

export type ScatterPoint = {
  id: string;
  x: number;
  y: number;
  /** Relative size (e.g. enrollment). */
  size: number;
  href?: string;
  tip: React.ReactNode;
  highlight?: boolean;
  /** Overrides the chart color for this point. */
  color?: string;
  /** Fixed radius in px (ignores `size`). */
  r?: number;
};

type Props = {
  points: ScatterPoint[];
  xLabel: string;
  yLabel: string;
  xDomain: [number, number];
  yDomain: [number, number];
  xFormat?: (v: number) => string;
  yFormat?: (v: number) => string;
  height?: number;
  color?: string;
  /** Draw a dashed y = x reference line with labels on either side. */
  diagonal?: { above: string; below: string };
  /** Draw a dashed horizontal reference line at `y` with labels above/below. */
  midline?: { y: number; above: string; below: string };
};

const M = { t: 12, r: 12, b: 40, l: 46 };

/** Bubble scatter; hover a bubble for details, click to open it. */
export function ScatterChart({
  points,
  xLabel,
  yLabel,
  xDomain,
  yDomain,
  xFormat = (v) => v.toFixed(0),
  yFormat = (v) => v.toFixed(1),
  height = 340,
  color = "var(--series-1)",
  diagonal,
  midline,
}: Props) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<string | null>(null);
  const tip = useHoverTip();
  const router = useRouter();

  const iw = Math.max(10, width - M.l - M.r);
  const ih = height - M.t - M.b;
  const X = (v: number) => M.l + ((v - xDomain[0]) / (xDomain[1] - xDomain[0])) * iw;
  const Y = (v: number) => M.t + ih - ((v - yDomain[0]) / (yDomain[1] - yDomain[0])) * ih;
  const maxSize = Math.max(1, ...points.map((p) => p.size));
  const R = (s: number) => 3.5 + Math.sqrt(s / maxSize) * 13;
  const ticks = (d: [number, number], n = 5) => Array.from({ length: n + 1 }, (_, i) => d[0] + ((d[1] - d[0]) * i) / n);

  // Draw big bubbles first so small ones stay hoverable.
  const sorted = [...points].sort((a, b) => b.size - a.size);

  return (
    <div ref={ref} className="w-full select-none">
      <svg width={width} height={height} className="block overflow-visible" role="img" aria-label={`${yLabel} vs ${xLabel}`}>
        {ticks(yDomain).map((t, i) => (
          <g key={`y${i}`}>
            <line x1={M.l} x2={width - M.r} y1={Y(t)} y2={Y(t)} stroke={i === 0 ? "var(--chart-axis)" : "var(--chart-grid)"} />
            <text x={M.l - 8} y={Y(t) + 3.5} textAnchor="end" fontSize={11} fill="var(--chart-tick)" className="tabular">
              {yFormat(t)}
            </text>
          </g>
        ))}
        {ticks(xDomain).map((t, i) => (
          <text key={`x${i}`} x={X(t)} y={M.t + ih + 16} textAnchor="middle" fontSize={11} fill="var(--chart-tick)" className="tabular">
            {xFormat(t)}
          </text>
        ))}
        <text x={M.l + iw / 2} y={height - 4} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">
          {xLabel}
        </text>
        <text
          transform={`translate(12 ${M.t + ih / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={11}
          fill="var(--muted-foreground)"
        >
          {yLabel}
        </text>
        {diagonal &&
          (() => {
            const lo = Math.max(xDomain[0], yDomain[0]);
            const hi = Math.min(xDomain[1], yDomain[1]);
            return (
              <g pointerEvents="none">
                <line x1={X(lo)} y1={Y(lo)} x2={X(hi)} y2={Y(hi)} stroke="var(--muted-foreground)" strokeDasharray="5 5" opacity={0.6} />
                <text x={X(xDomain[0]) + 8} y={M.t + 14} fontSize={11} fill="var(--muted-foreground)">
                  ↖ {diagonal.above}
                </text>
                <text x={X(xDomain[1]) - 8} y={M.t + ih - 8} fontSize={11} fill="var(--muted-foreground)" textAnchor="end">
                  {diagonal.below} ↘
                </text>
              </g>
            );
          })()}
        {midline && (
          <g pointerEvents="none">
            <line x1={M.l} x2={width - M.r} y1={Y(midline.y)} y2={Y(midline.y)} stroke="var(--muted-foreground)" strokeDasharray="5 5" opacity={0.6} />
            <text x={M.l + 6} y={Y(midline.y) - 6} fontSize={11} fill="var(--muted-foreground)">
              ↑ {midline.above}
            </text>
            <text x={M.l + 6} y={Y(midline.y) + 15} fontSize={11} fill="var(--muted-foreground)">
              ↓ {midline.below}
            </text>
          </g>
        )}
        {sorted.map((p) => {
          const active = hover === p.id;
          return (
            <circle
              key={p.id}
              cx={X(p.x)}
              cy={Y(p.y)}
              r={p.r ?? R(p.size)}
              fill={p.color ?? color}
              fillOpacity={active ? 0.95 : hover ? 0.18 : p.highlight ? 0.7 : 0.42}
              stroke={active ? "var(--foreground)" : "var(--chart-surface)"}
              strokeWidth={active ? 2 : 1.5}
              className="cursor-pointer transition-[fill-opacity]"
              onPointerMove={(e) => {
                setHover(p.id);
                tip.show(e, p.tip);
              }}
              onPointerLeave={() => {
                setHover(null);
                tip.hide();
              }}
              onClick={() => {
                tip.hide();
                if (p.href) router.push(p.href);
              }}
            />
          );
        })}
      </svg>
    </div>
  );
}
