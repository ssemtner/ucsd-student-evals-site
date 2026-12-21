"use client";

import { cn } from "@/lib/utils";
import { num, pct, sum } from "@/lib/evals";
import { TipRow, TipTitle, TipDivider, useTipProps } from "./hover-tip";
import { useWidth } from "./use-width";

type Props = {
  values: number[];
  colors: string[];
  labels: readonly string[];
  /** Title shown at the top of the tooltip. */
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  unit?: string;
  variant?: "thin" | "medium" | "tall";
  /** Print "A 37%" inside wide-enough parts (tall variant only). */
  inlineLabels?: boolean;
  /** Text color for inline labels, per part (defaults to white). */
  inks?: string[];
  footer?: React.ReactNode;
  className?: string;
};

/** A whole split into parts. Every part shows the full breakdown on hover. */
export function SegmentedBar({
  values,
  colors,
  labels,
  title,
  subtitle,
  unit = "students",
  variant = "thin",
  inlineLabels,
  inks,
  footer,
  className,
}: Props) {
  const tipProps = useTipProps();
  const [ref, width] = useWidth();
  const total = sum(values);
  // Inline label that actually fits the part's pixel width (≈6.8px per char + padding).
  const inlineText = (i: number) => {
    const share = values[i] / total;
    const px = width * share - 16;
    const full = `${labels[i]} ${pct(share)}`;
    if (full.length * 6.8 <= px) return { label: labels[i], value: pct(share) };
    if (pct(share).length * 6.8 <= px) return { label: null, value: pct(share) };
    return null;
  };
  const h = variant === "tall" ? "h-8" : variant === "medium" ? "h-3" : "h-2";
  const radius = variant === "tall" ? "rounded-[5px]" : "rounded-full";

  if (!total) {
    return <div ref={ref} className={cn("w-full rounded-full bg-muted", h, className)} title="No data" />;
  }

  const tip = (hovered: number) => (
    <>
      {title && <TipTitle sub={subtitle}>{title}</TipTitle>}
      {values.map((v, i) => (
        <TipRow
          key={i}
          color={colors[i]}
          label={labels[i]}
          value={pct(v / total, 1)}
          sub={num(v)}
          strong={i === hovered}
        />
      ))}
      <TipDivider />
      <TipRow label={`Total ${unit}`} value={num(total)} />
      {footer}
    </>
  );

  return (
    <div ref={ref} className={cn("seg-group flex w-full gap-[2px]", h, className)} role="img" aria-label={labels.map((l, i) => `${l} ${pct(values[i] / total)}`).join(", ")}>
      {values.map((v, i) =>
        v > 0 ? (
          <div
            key={i}
            className={cn(
              "seg flex min-w-[3px] items-center overflow-hidden transition-opacity",
              radius,
              variant === "tall" && "px-2 text-xs font-semibold",
            )}
            style={{ flexGrow: v, flexBasis: 0, background: colors[i], color: inks?.[i] ?? "#fff" }}
            {...tipProps(() => tip(i))}
          >
            {variant === "tall" && inlineLabels && inlineText(i) && (
              <span className="whitespace-nowrap">
                {inlineText(i)!.label} <span className="opacity-80">{inlineText(i)!.value}</span>
              </span>
            )}
          </div>
        ) : null,
      )}
    </div>
  );
}
