"use client";

import { useState } from "react";
import { num, pct, sum } from "@/lib/evals";
import { TipRow, TipTitle, useTipProps } from "./hover-tip";
import { useWidth } from "./use-width";

export type ColumnSeries = { name: string; color: string; values: number[] };

type Props = {
  categories: readonly string[];
  series: ColumnSeries[];
  /** "percent" normalizes each series to its own total. */
  mode?: "percent" | "count";
  height?: number;
  /** Category names for the tooltip title (defaults to `categories`). */
  categoryNames?: readonly string[];
  /** Print the value above each column (single series only). */
  valueLabels?: boolean;
  unit?: string;
  ariaLabel?: string;
};

const M = { t: 18, r: 4, b: 26, l: 40 };

function columnPath(x: number, y: number, w: number, h: number, r = 4) {
  if (h <= 0.5) return "";
  r = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/** Round step (1, 2 or 5 × 10^k) giving about `target` intervals up to `max`. */
function niceStep(max: number, target = 4) {
  const raw = Math.max(max, 1e-9) / target;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f <= 1.2 ? 1 : f <= 2.5 ? 2 : f <= 6 ? 5 : 10) * p;
}

/** Grouped columns with a hover band that reports every series in that category. */
export function ColumnChart({
  categories,
  series,
  mode = "percent",
  height = 240,
  categoryNames,
  valueLabels,
  unit = "students",
  ariaLabel,
}: Props) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const tipProps = useTipProps();

  const totals = series.map((s) => sum(s.values));
  const norm = series.map((s, si) => s.values.map((v) => (mode === "percent" ? (totals[si] ? v / totals[si] : 0) : v)));
  const peak = Math.max(0.0001, ...norm.flat());
  const step = mode === "percent" ? Math.max(0.05, niceStep(peak)) : Math.max(1, niceStep(peak));
  const max = Math.ceil((peak * 1.02) / step) * step;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);

  const iw = Math.max(10, width - M.l - M.r);
  const ih = height - M.t - M.b;
  const band = iw / categories.length;
  const gap = 2;
  const barW = Math.max(3, Math.min(26, (band * 0.74 - gap * (series.length - 1)) / series.length));
  const groupW = barW * series.length + gap * (series.length - 1);
  const y = (v: number) => M.t + ih - (v / max) * ih;
  const tickLabel = (t: number) =>
    mode === "percent" ? `${Math.round(t * 100)}%` : t >= 1000 ? `${(t / 1000).toFixed(t % 1000 ? 1 : 0)}K` : `${Math.round(t)}`;
  const showEvery = band < 30 ? Math.ceil(30 / band) : 1;

  const tip = (ci: number) => (
    <>
      <TipTitle>{categoryNames?.[ci] ?? categories[ci]}</TipTitle>
      {series.map((s, si) => (
        <TipRow
          key={si}
          color={s.color}
          label={s.name}
          value={mode === "percent" ? pct(norm[si][ci], 1) : num(s.values[ci])}
          sub={mode === "percent" ? num(s.values[ci]) : totals[si] ? pct(s.values[ci] / totals[si]) : "—"}
        />
      ))}
      <div className="mt-1 text-[11px] text-muted-foreground">
        {mode === "percent" ? `% of each group's ${unit} · count` : `${unit} · % of group`}
      </div>
    </>
  );

  return (
    <div ref={ref} className="w-full select-none" onPointerLeave={() => setHover(null)}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block overflow-visible">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={M.l} x2={width - M.r} y1={y(t)} y2={y(t)} stroke={i === 0 ? "var(--chart-axis)" : "var(--chart-grid)"} />
            <text x={M.l - 8} y={y(t) + 3.5} textAnchor="end" fontSize={11} fill="var(--chart-tick)" className="tabular">
              {tickLabel(t)}
            </text>
          </g>
        ))}
        {categories.map((c, ci) => {
          const x0 = M.l + band * ci;
          const gx = x0 + (band - groupW) / 2;
          return (
            <g key={ci}>
              {hover === ci && (
                <rect x={x0 + 1} y={M.t - 6} width={band - 2} height={ih + 6} rx={6} fill="var(--brand)" opacity={0.07} />
              )}
              {series.map((s, si) => {
                const v = norm[si][ci];
                const h = (v / max) * ih;
                return (
                  <path
                    key={si}
                    d={columnPath(gx + si * (barW + gap), y(v), barW, h)}
                    fill={s.color}
                    opacity={hover == null || hover === ci ? 1 : 0.55}
                    className="transition-opacity"
                  />
                );
              })}
              {valueLabels && series.length === 1 && norm[0][ci] > 0 && (
                <text
                  x={x0 + band / 2}
                  y={y(norm[0][ci]) - 6}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill="var(--foreground)"
                  className="tabular"
                >
                  {mode === "percent" ? pct(norm[0][ci]) : num(series[0].values[ci])}
                </text>
              )}
              {ci % showEvery === 0 && (
                <text x={x0 + band / 2} y={height - 8} textAnchor="middle" fontSize={11} fill="var(--chart-tick)">
                  {c}
                </text>
              )}
              <rect
                x={x0}
                y={M.t - 6}
                width={band}
                height={ih + M.b}
                fill="transparent"
                onPointerEnter={() => setHover(ci)}
                {...tipProps(() => tip(ci))}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
