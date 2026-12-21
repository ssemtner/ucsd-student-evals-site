"use client";

import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { GRADE_COLORS, GRADE_INKS, GRADE_NAMES, GRADES, num, pct, sum } from "@/lib/evals";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { TipRow } from "@/components/charts/hover-tip";

export function Panel({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-2xl border bg-card text-card-foreground shadow-xs", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-4">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn("px-5 pt-3 pb-5", bodyClassName)}>{children}</div>
    </section>
  );
}

export function InfoHint({ children }: { children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="inline-flex text-muted-foreground/70 hover:text-foreground" aria-label="More info">
          <Info className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-72 text-pretty">{children}</TooltipContent>
    </Tooltip>
  );
}

export function StatTile({
  label,
  value,
  sub,
  delta,
  deltaGoodWhenUp = true,
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  delta?: number | null;
  deltaGoodWhenUp?: boolean | null;
  hint?: React.ReactNode;
  className?: string;
}) {
  const showDelta = delta != null && Number.isFinite(delta);
  const good = showDelta && deltaGoodWhenUp != null ? (delta! >= 0) === deltaGoodWhenUp : null;
  return (
    <div className={cn("rounded-2xl border bg-card px-4 py-3.5 shadow-xs", className)}>
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {label}
        {hint && <InfoHint>{hint}</InfoHint>}
      </div>
      <div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>
      <div className="mt-0.5 flex min-h-4 items-center gap-1.5 text-xs text-muted-foreground">
        {showDelta && Math.abs(delta!) >= 0.005 && (
          <span
            className={cn(
              "font-medium tabular",
              good == null ? "" : good ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
            )}
          >
            {delta! > 0 ? "▲" : "▼"} {Math.abs(delta!).toFixed(2)}
          </span>
        )}
        {sub}
      </div>
    </div>
  );
}

export function GradeLegend({ grades = GRADES, className }: { grades?: readonly string[]; className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-muted-foreground", className)}>
      {grades.map((g) => {
        const i = GRADES.indexOf(g as (typeof GRADES)[number]);
        return (
          <span key={g} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: GRADE_COLORS[i] }} />
            {GRADE_NAMES[i]}
          </span>
        );
      })}
    </div>
  );
}

/** Compact grade bar with a tooltip that includes GPA. */
export function GradeBar({
  grades,
  title,
  subtitle,
  variant = "medium",
  className,
  shared,
}: {
  grades: number[];
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  variant?: "thin" | "medium" | "tall";
  className?: string;
  shared?: boolean;
}) {
  const total = sum(grades.slice(0, 5));
  const a = total ? grades[0] / total : null;
  return (
    <SegmentedBar
      values={grades}
      colors={GRADE_COLORS}
      labels={GRADE_NAMES}
      title={title}
      subtitle={subtitle}
      variant={variant}
      className={className}
      inlineLabels={variant === "tall"}
      inks={GRADE_INKS}
      footer={
        <>
          {a != null && <TipRow label="A rate (letter grades)" value={pct(a)} />}
          {shared && (
            <div className="mt-1.5 max-w-64 text-[11px] leading-snug text-muted-foreground">
              Grades for this offering are reported combined across sections/instructors.
            </div>
          )}
        </>
      }
    />
  );
}

export function GpaPill({ value, className }: { value: number | null; className?: string }) {
  if (value == null) return <span className="text-muted-foreground">—</span>;
  return <span className={cn("font-semibold tabular", className)}>{value.toFixed(2)}</span>;
}

export function Dot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-[3px]", className)} style={{ background: color }} />;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="pointer-events-none inline-flex h-5 items-center gap-0.5 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
      {children}
    </kbd>
  );
}

export function ResponseRate({ responses, enrollment }: { responses: number; enrollment: number }) {
  return (
    <span className="tabular">
      {pct(enrollment ? responses / enrollment : null)}{" "}
      <span className="text-muted-foreground">
        ({num(responses)}/{num(enrollment)})
      </span>
    </span>
  );
}
