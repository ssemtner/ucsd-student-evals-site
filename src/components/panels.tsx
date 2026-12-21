"use client";

import { useState } from "react";
import type { Aggregate } from "@/lib/types";
import {
  ATTENDANCE,
  ATTENDANCE_COLORS,
  GRADES,
  GRADE_NAMES,
  HOURS,
  LEGACY_HOURS,
  LIKERT_INKS,
  fmt,
  num,
  pct,
  sum,
} from "@/lib/evals";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ColumnChart, type ColumnSeries } from "@/components/charts/column-chart";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { GradeBar, GradeLegend, InfoHint, Panel } from "./blocks";

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      className="h-8"
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} className="h-8 px-2.5 text-xs data-[state=on]:bg-accent data-[state=on]:text-accent-foreground">
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** Big GPA number + tall segmented grade bar. */
export function GradeHero({
  agg,
  title,
  delta,
  baselineLabel,
}: {
  agg: Aggregate;
  title: string;
  delta?: number | null;
  baselineLabel?: string;
}) {
  const letter = sum(agg.actualGrades.slice(0, 5));
  const total = sum(agg.actualGrades);
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-xs sm:p-6">
      <div className="grid items-end gap-6 md:grid-cols-[auto_1fr] md:gap-10">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            Average GPA received
            <InfoHint>
              4-point GPA over A–F letter grades from the registrar&apos;s &quot;grades received&quot; report. P/NP excluded. Combined
              reports shared across sections are counted once.
            </InfoHint>
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="text-6xl font-semibold tracking-tighter">{fmt(agg.gpa)}</span>
            {delta != null && Math.abs(delta) >= 0.005 && (
              <span
                className={
                  delta > 0 ? "text-sm font-medium text-emerald-600 dark:text-emerald-400" : "text-sm font-medium text-red-600 dark:text-red-400"
                }
                title={baselineLabel}
              >
                {delta > 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(2)}
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {num(total)} grades · {pct(letter ? agg.actualGrades[0] / letter : null)} A
          </div>
        </div>
        <div className="min-w-0">
          <GradeBar
            grades={agg.actualGrades}
            variant="tall"
            title={title}
            subtitle={`GPA ${fmt(agg.gpa)} · expected ${fmt(agg.expectedGpa)}`}
          />
          <GradeLegend className="mt-2.5" />
        </div>
      </div>
    </div>
  );
}

/** Grade distribution with received-vs-expected and per-group comparisons. */
export function GradeDistributionPanel({
  agg,
  groups,
  groupLabel = "instructor",
  className,
}: {
  agg: Aggregate;
  /** Optional groups (e.g. instructors) for the comparison mode. */
  groups?: ColumnSeries[];
  groupLabel?: string;
  className?: string;
}) {
  const [view, setView] = useState<"expected" | "groups">("expected");
  const [mode, setMode] = useState<"percent" | "count">("percent");
  const showGroups = view === "groups" && groups && groups.length > 0;
  const series: ColumnSeries[] = showGroups
    ? groups!
    : [
        { name: "Received", color: "var(--series-1)", values: agg.actualGrades },
        { name: "Expected", color: "var(--series-2)", values: agg.expectedGrades },
      ];
  return (
    <Panel
      className={className}
      title="Grade distribution"
      description={
        showGroups
          ? `Grades received, by ${groupLabel}`
          : "Grades received (registrar) vs. grades students expected (survey)"
      }
      actions={
        <>
          {groups && groups.length > 0 && (
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { value: "expected", label: "vs expected" },
                { value: "groups", label: `By ${groupLabel}` },
              ]}
            />
          )}
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: "percent", label: "%" },
              { value: "count", label: "#" },
            ]}
          />
        </>
      }
    >
      <ColumnChart
        categories={GRADES}
        categoryNames={GRADE_NAMES}
        series={series}
        mode={mode}
        height={260}
        ariaLabel="Grade distribution"
      />
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} />
            {s.name}
            <span className="tabular opacity-70">({num(sum(s.values))})</span>
          </span>
        ))}
      </div>
    </Panel>
  );
}

export function HoursPanel({ agg, className }: { agg: Aggregate; className?: string }) {
  const legacy = sum(agg.legacyHours);
  const modern = sum(agg.hours);
  return (
    <Panel
      className={className}
      title="Hours per week outside class"
      description={`Average ${fmt(agg.avgHours, 1)} hrs · ${num(modern + legacy)} responses`}
    >
      {modern > 0 ? (
        <ColumnChart
          categories={HOURS}
          series={[{ name: "Respondents", color: "var(--series-1)", values: agg.hours }]}
          height={190}
          unit="respondents"
          ariaLabel="Hours per week histogram"
        />
      ) : (
        <ColumnChart
          categories={LEGACY_HOURS}
          series={[{ name: "Respondents", color: "var(--series-1)", values: agg.legacyHours }]}
          height={190}
          unit="respondents"
        />
      )}
      {modern > 0 && legacy > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          + {num(legacy)} responses from the 2023 form (4 coarse bands), included in the average only.
        </p>
      )}
      <div className="mt-5">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          How often students attended / engaged with course materials
        </div>
        <SegmentedBar
          values={agg.attendance}
          colors={ATTENDANCE_COLORS}
          labels={ATTENDANCE}
          variant="tall"
          inlineLabels
          inks={LIKERT_INKS}
          unit="respondents"
          title="Attendance & engagement"
        />
      </div>
    </Panel>
  );
}
