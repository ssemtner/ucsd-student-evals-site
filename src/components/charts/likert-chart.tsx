"use client";

import { cn } from "@/lib/utils";
import { LIKERT, LIKERT_COLORS, QUESTIONS, fmt, likertAgree, likertMean, num, pct } from "@/lib/evals";
import { TipDivider, TipRow, TipTitle, useTipProps } from "./hover-tip";

type Props = {
  /** 11 × [SA, A, N, D, SD, N/A] */
  ratings: number[][];
  /** Optional baseline (e.g. whole course) for the delta column. */
  baseline?: number[][];
  baselineLabel?: string;
};

/**
 * Diverging stacked bars centered on "neutral": agreement extends right,
 * disagreement left. Hovering a row shows the full question and every count.
 */
export function LikertChart({ ratings, baseline, baselineLabel = "Course average" }: Props) {
  const tipProps = useTipProps();

  // One shared scale for every row: the widest side (agree or disagree, incl. half of neutral)
  // just reaches the edge, so bar lengths are comparable across questions and never clipped.
  const extent = Math.max(
    0.05,
    ...ratings.map((c) => {
      const n = c[0] + c[1] + c[2] + c[3] + c[4];
      if (!n) return 0;
      return Math.max(c[0] + c[1] + c[2] / 2, c[3] + c[4] + c[2] / 2) / n;
    }),
  );
  const scale = 0.5 / extent;

  return (
    <div className="space-y-1">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_3rem] items-end gap-3 pb-1 text-[11px] text-muted-foreground sm:grid-cols-[minmax(0,15rem)_1fr_3.5rem_3.5rem]">
        <span />
        <span className="flex justify-between">
          <span>← Disagree</span>
          <span>Agree →</span>
        </span>
        <span className="text-right">Mean</span>
        <span className="hidden text-right sm:block">{baseline ? "vs avg" : "Agree"}</span>
      </div>
      {QUESTIONS.map((q, qi) => {
        const c = ratings[qi] ?? [0, 0, 0, 0, 0, 0];
        const n = c[0] + c[1] + c[2] + c[3] + c[4];
        const p = c.slice(0, 5).map((v) => (n ? v / n : 0));
        const left = p[3] + p[4] + p[2] / 2;
        const mean = likertMean(c);
        const base = baseline ? likertMean(baseline[qi]) : null;
        const delta = mean != null && base != null ? mean - base : null;
        const newGroup = qi === 0 || QUESTIONS[qi - 1].group !== q.group;
        return (
          <div key={qi}>
            {newGroup && (
              <div className="pt-3 pb-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                About the {q.group.toLowerCase()}
              </div>
            )}
            <div
              className="group grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_3rem] items-center gap-3 rounded-md py-1.5 hover:bg-accent/50 sm:grid-cols-[minmax(0,15rem)_1fr_3.5rem_3.5rem]"
              {...tipProps(() => (
                <>
                  <TipTitle sub={`${num(n)} responses${c[5] ? ` · ${num(c[5])} N/A` : ""}`}>{q.full}</TipTitle>
                  {LIKERT.map((l, i) => (
                    <TipRow key={l} color={LIKERT_COLORS[i]} label={l} value={pct(p[i], 1)} sub={num(c[i])} />
                  ))}
                  <TipDivider />
                  <TipRow label="Mean (1–5)" value={fmt(mean)} strong />
                  <TipRow label="Agree or strongly agree" value={pct(likertAgree(c))} />
                  {base != null && <TipRow label={baselineLabel} value={fmt(base)} />}
                </>
              ))}
            >
              <span className="truncate text-[13px]">{q.short}</span>
              {/* Every segment is positioned against the full track: strongly disagree starts at
                  0.5 - (SD + D + N/2)·scale, neutral straddles the center, agree extends right. */}
              <div className="relative h-3.5 overflow-hidden">
                {(() => {
                  let x = 0.5 - left * scale;
                  return [4, 3, 2, 1, 0].map((i) => {
                    const start = x;
                    x += p[i] * scale;
                    return p[i] > 0 ? (
                      <span
                        key={i}
                        className="absolute inset-y-0 rounded-[3px]"
                        style={{
                          left: `calc(${start * 100}% + 1px)`,
                          width: `max(2px, calc(${p[i] * scale * 100}% - 2px))`,
                          background: LIKERT_COLORS[i],
                        }}
                      />
                    ) : null;
                  });
                })()}
                <span className="absolute inset-y-[-2px] left-1/2 w-px bg-foreground/40" />
              </div>
              <span className="text-right text-[13px] font-semibold tabular">{fmt(mean)}</span>
              <span
                className={cn(
                  "hidden text-right text-xs tabular sm:block",
                  delta == null
                    ? "text-muted-foreground"
                    : delta > 0.05
                      ? "text-emerald-600 dark:text-emerald-400"
                      : delta < -0.05
                        ? "text-red-600 dark:text-red-400"
                        : "text-muted-foreground",
                )}
              >
                {baseline ? (delta == null ? "—" : `${delta > 0 ? "+" : ""}${delta.toFixed(2)}`) : pct(likertAgree(c))}
              </span>
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-x-4 gap-y-1 pt-3 text-xs text-muted-foreground">
        {[4, 3, 2, 1, 0].map((i) => (
          <span key={i} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: LIKERT_COLORS[i] }} />
            {LIKERT[i]}
          </span>
        ))}
      </div>
    </div>
  );
}
