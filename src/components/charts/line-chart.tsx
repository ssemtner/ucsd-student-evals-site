"use client";

import { useState } from "react";
import { TipRow, TipTitle, useHoverTip } from "./hover-tip";
import { useWidth } from "./use-width";

export type LineSeries = { name: string; color: string; values: (number | null)[]; dashed?: boolean };

type Props = {
  xs: string[];
  /** Full labels for the tooltip title. */
  xNames?: string[];
  series: LineSeries[];
  yMin: number;
  yMax: number;
  yStep?: number;
  format?: (v: number) => string;
  height?: number;
  /** Extra tooltip content for a given x index. */
  extra?: (i: number) => React.ReactNode;
  ariaLabel?: string;
};

const M = { t: 14, r: 14, b: 26, l: 40 };

/** Multi-series line chart over an ordinal axis with crosshair + tooltip. */
export function LineChart({
  xs,
  xNames,
  series,
  yMin,
  yMax,
  yStep,
  format = (v) => v.toFixed(2),
  height = 240,
  extra,
  ariaLabel,
}: Props) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const tip = useHoverTip();

  const iw = Math.max(10, width - M.l - M.r);
  const ih = height - M.t - M.b;
  const n = xs.length;
  const X = (i: number) => M.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const Y = (v: number) => M.t + ih - ((v - yMin) / (yMax - yMin)) * ih;
  const step =
    yStep ?? [0.1, 0.2, 0.25, 0.5, 1, 2, 5].find((st) => (yMax - yMin) / st <= 5) ?? (yMax - yMin) / 4;
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax + 1e-9; v += step) ticks.push(v);
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(iw / 52))));

  const pathFor = (values: (number | null)[]) => {
    let d = "";
    let pen = false;
    values.forEach((v, i) => {
      if (v == null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  const tipContent = (i: number) => (
    <>
      <TipTitle>{xNames?.[i] ?? xs[i]}</TipTitle>
      {series.map((s) => (
        <TipRow key={s.name} color={s.color} label={s.name} value={s.values[i] == null ? "—" : format(s.values[i]!)} />
      ))}
      {extra?.(i)}
    </>
  );

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = n <= 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(((px - M.l) / iw) * (n - 1))));
    setHover(i);
    tip.show(e, tipContent(i));
  };

  return (
    <div ref={ref} className="w-full select-none">
      <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block overflow-visible">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={M.l} x2={width - M.r} y1={Y(t)} y2={Y(t)} stroke={i === 0 ? "var(--chart-axis)" : "var(--chart-grid)"} />
            <text x={M.l - 8} y={Y(t) + 3.5} textAnchor="end" fontSize={11} fill="var(--chart-tick)" className="tabular">
              {format(t)}
            </text>
          </g>
        ))}
        {xs.map((x, i) =>
          // Evenly spaced labels anchored on the latest term so the end never collides.
          (n - 1 - i) % labelEvery === 0 ? (
            <text key={i} x={X(i)} y={height - 8} textAnchor="middle" fontSize={11} fill={hover === i ? "var(--foreground)" : "var(--chart-tick)"}>
              {x}
            </text>
          ) : null,
        )}
        {hover != null && <line x1={X(hover)} x2={X(hover)} y1={M.t} y2={M.t + ih} stroke="var(--chart-axis)" />}
        {series.map((s) => (
          <path
            key={s.name}
            d={pathFor(s.values)}
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={s.dashed ? "5 4" : undefined}
          />
        ))}
        {series.map((s) =>
          s.values.map((v, i) =>
            v == null ? null : (
              <circle
                key={`${s.name}-${i}`}
                cx={X(i)}
                cy={Y(v)}
                r={hover === i ? 5.5 : 4}
                fill={s.color}
                stroke="var(--chart-surface)"
                strokeWidth={2}
              />
            ),
          ),
        )}
        <rect
          x={M.l - 12}
          y={M.t}
          width={iw + 24}
          height={ih + M.b}
          fill="transparent"
          onPointerMove={onMove}
          onPointerLeave={() => {
            setHover(null);
            tip.hide();
          }}
        />
      </svg>
    </div>
  );
}
