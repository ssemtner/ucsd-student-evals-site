"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, ArrowUpRight } from "lucide-react";
import type { Aggregate, Section } from "@/lib/types";
import {
  GRADES,
  GRADE_NAMES,
  HOURS,
  QUESTIONS,
  aggregate,
  displayName,
  fmt,
  groupBy,
  instructorHref,
  likertAgree,
  likertMean,
  num,
  pct,
  shortTerm,
  uniqueTerms,
} from "@/lib/evals";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ColumnChart } from "@/components/charts/column-chart";
import { LineChart } from "@/components/charts/line-chart";
import { TipDivider, TipRow, TipTitle, useTipProps } from "@/components/charts/hover-tip";
import { GradeBar, Panel } from "@/components/blocks";
import { Segmented } from "@/components/panels";
import { SectionsTable } from "@/components/sections-table";

const A_COLOR = "var(--series-1)";
const B_COLOR = "var(--series-2)";
const BASE_COLOR = "var(--grade-c)";

type Ins = { id: number; name: string; sections: Section[] };

export function CompareView({
  instructors,
  base,
  code,
}: {
  instructors: Ins[];
  colorOf: Map<number, string>;
  base: Aggregate;
  code: string;
}) {
  const [a, setA] = useState(String(instructors[0]?.id ?? ""));
  const [b, setB] = useState(String(instructors[1]?.id ?? ""));
  const [mode, setMode] = useState<"percent" | "count">("percent");
  const insA = instructors.find((i) => String(i.id) === a) ?? instructors[0];
  const insB = instructors.find((i) => String(i.id) === b) ?? instructors[1];
  const aggA = useMemo(() => aggregate(insA.sections), [insA]);
  const aggB = useMemo(() => aggregate(insB.sections), [insB]);
  // Only terms where at least one of the two taught, so lines aren't mostly gaps.
  const terms = useMemo(() => uniqueTerms([...insA.sections, ...insB.sections]), [insA, insB]);
  const termA = useMemo(() => groupBy(insA.sections, (s) => s.term.id), [insA]);
  const termB = useMemo(() => groupBy(insB.sections, (s) => s.term.id), [insB]);
  const nameA = displayName(insA.name);
  const nameB = displayName(insB.name);

  const picker = (value: string, onChange: (v: string) => void, other: string, color: string) => (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-10 w-full min-w-0 bg-card sm:w-64">
        <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {instructors.map((i) => (
          <SelectItem key={i.id} value={String(i.id)} disabled={String(i.id) === other}>
            {displayName(i.name)}
            <span className="text-muted-foreground"> · {i.sections.length} sec</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {picker(a, setA, b, A_COLOR)}
        <Button
          variant="ghost"
          size="icon"
          className="self-center"
          onClick={() => {
            setA(b);
            setB(a);
          }}
          aria-label="Swap"
        >
          <ArrowLeftRight />
        </Button>
        {picker(b, setB, a, B_COLOR)}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <WhoCard ins={insA} agg={aggA} other={aggB} color={A_COLOR} />
        <WhoCard ins={insB} agg={aggB} other={aggA} color={B_COLOR} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel
          title="Grade distribution"
          description={`Grades received, with all ${code} sections for reference`}
          actions={
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: "percent", label: "%" },
                { value: "count", label: "#" },
              ]}
            />
          }
        >
          <ColumnChart
            categories={GRADES}
            categoryNames={GRADE_NAMES}
            mode={mode}
            series={[
              { name: nameA, color: A_COLOR, values: aggA.actualGrades },
              { name: nameB, color: B_COLOR, values: aggB.actualGrades },
              ...(mode === "percent" ? [{ name: `All ${code}`, color: BASE_COLOR, values: base.actualGrades }] : []),
            ]}
            height={250}
          />
          <Legend items={[[nameA, A_COLOR], [nameB, B_COLOR], ...(mode === "percent" ? [[`All ${code}`, BASE_COLOR] as [string, string]] : [])]} />
        </Panel>
        <Panel title="Hours per week outside class" description={`${nameA} ${fmt(aggA.avgHours, 1)} hrs · ${nameB} ${fmt(aggB.avgHours, 1)} hrs`}>
          <ColumnChart
            categories={HOURS}
            unit="respondents"
            series={[
              { name: nameA, color: A_COLOR, values: aggA.hours },
              { name: nameB, color: B_COLOR, values: aggB.hours },
            ]}
            height={250}
          />
          <Legend items={[[nameA, A_COLOR], [nameB, B_COLOR]]} />
        </Panel>
      </div>

      <Panel title="Ratings head-to-head" description={`Mean score out of 5 · ring = all ${code} sections · hover for details`}>
        <DotPlot ratingsA={aggA.ratings} ratingsB={aggB.ratings} baseline={base.ratings} nameA={nameA} nameB={nameB} code={code} />
      </Panel>

      {terms.length > 1 && (
        <Panel title="GPA by term" description="Terms each instructor taught this course">
          <LineChart
            xs={terms.map((t) => shortTerm(t.name))}
            xNames={terms.map((t) => t.name)}
            series={[
              { name: nameA, color: A_COLOR, values: terms.map((t) => (termA.get(t.id) ? aggregate(termA.get(t.id)!).gpa : null)) },
              { name: nameB, color: B_COLOR, values: terms.map((t) => (termB.get(t.id) ? aggregate(termB.get(t.id)!).gpa : null)) },
            ]}
            yMin={1.5}
            yMax={4}
            yStep={0.5}
            height={220}
          />
          <Legend items={[[nameA, A_COLOR], [nameB, B_COLOR]]} />
        </Panel>
      )}

      <Panel title="Their sections" description="Both instructors, every term">
        <SectionsTable
          sections={[...insA.sections, ...insB.sections]}
          context="course"
          colorFor={(s) => (s.instructor.id === insA.id ? A_COLOR : B_COLOR)}
        />
      </Panel>
    </div>
  );
}

function Legend({ items }: { items: [string, string][] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map(([n, c]) => (
        <span key={n} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: c }} />
          {n}
        </span>
      ))}
    </div>
  );
}

function WhoCard({ ins, agg, other, color }: { ins: Ins; agg: Aggregate; other: Aggregate; color: string }) {
  const terms = uniqueTerms(ins.sections).map((t) => shortTerm(t.name));
  const stat = (label: string, v: number | null, o: number | null, digits = 2, upGood: boolean | null = true) => {
    const better = v != null && o != null && upGood != null && Math.abs(v - o) >= 0.01 ? (v > o) === upGood : null;
    return (
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="mt-0.5 flex items-baseline gap-1.5 text-2xl font-semibold tracking-tight tabular">
          {fmt(v, digits)}
          {better && <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">higher</span>}
        </div>
      </div>
    );
  };
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card p-5 shadow-xs">
      <span className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold">{displayName(ins.name)}</div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground">
            {agg.sections} section{agg.sections === 1 ? "" : "s"} · {num(agg.enrollment)} students · {terms.join(", ")}
          </div>
        </div>
        <Link
          href={instructorHref(ins.id)}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand hover:underline"
        >
          Profile <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-3">
        {stat("GPA", agg.gpa, other.gpa)}
        {stat("Expected", agg.expectedGpa, other.expectedGpa)}
        {stat("Hrs/wk", agg.avgHours, other.avgHours, 1, null)}
        {stat("Rating", agg.rating, other.rating)}
      </div>
      <GradeBar grades={agg.actualGrades} className="mt-4" title={displayName(ins.name)} subtitle={`GPA ${fmt(agg.gpa)}`} />
    </div>
  );
}

function DotPlot({
  ratingsA,
  ratingsB,
  baseline,
  nameA,
  nameB,
  code,
}: {
  ratingsA: number[][];
  ratingsB: number[][];
  baseline: number[][];
  nameA: string;
  nameB: string;
  code: string;
}) {
  const tipProps = useTipProps();
  const rows = QUESTIONS.map((q, i) => ({
    q,
    a: likertMean(ratingsA[i]),
    b: likertMean(ratingsB[i]),
    c: likertMean(baseline[i]),
    agreeA: likertAgree(ratingsA[i]),
    agreeB: likertAgree(ratingsB[i]),
  }));
  const vals = rows.flatMap((r) => [r.a, r.b, r.c]).filter((v): v is number => v != null);
  const lo = Math.max(1, Math.floor((Math.min(...vals, 4) - 0.1) * 2) / 2);
  const X = (v: number) => ((v - lo) / (5 - lo)) * 100;
  const ticks: number[] = [];
  for (let t = lo; t <= 5.001; t += 0.5) ticks.push(t);

  return (
    <div>
      {rows.map(({ q, a, b, c, agreeA, agreeB }, i) => {
        const lo2 = Math.min(a ?? 5, b ?? 5);
        const hi2 = Math.max(a ?? 0, b ?? 0);
        return (
          <div
            key={i}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_5.5rem] items-center gap-3 border-b border-border/60 py-2 last:border-0 hover:bg-accent/40 sm:grid-cols-[16rem_1fr_6rem]"
            {...tipProps(() => (
              <>
                <TipTitle>{q.full}</TipTitle>
                <TipRow color={A_COLOR} label={nameA} value={fmt(a)} sub={pct(agreeA)} />
                <TipRow color={B_COLOR} label={nameB} value={fmt(b)} sub={pct(agreeB)} />
                <TipDivider />
                <TipRow label={`All ${code}`} value={fmt(c)} />
                <div className="mt-1 text-[11px] text-muted-foreground">mean (1–5) · % agree</div>
              </>
            ))}
          >
            <span className="truncate text-[13px]">{q.short}</span>
            <div className="relative h-4">
              <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
              {a != null && b != null && (
                <span className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-foreground/25" style={{ left: `${X(lo2)}%`, width: `${X(hi2) - X(lo2)}%` }} />
              )}
              {c != null && (
                <span
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-muted-foreground bg-card"
                  style={{ left: `${X(c)}%` }}
                />
              )}
              {b != null && (
                <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card" style={{ left: `${X(b)}%`, background: B_COLOR }} />
              )}
              {a != null && (
                <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card" style={{ left: `${X(a)}%`, background: A_COLOR }} />
              )}
            </div>
            <span className="text-right text-xs tabular text-muted-foreground">
              <b className="text-foreground">{fmt(a)}</b> / {fmt(b)}
            </span>
          </div>
        );
      })}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_5.5rem] gap-3 pt-1.5 sm:grid-cols-[16rem_1fr_6rem]">
        <span />
        <div className="relative h-4 text-[11px] text-muted-foreground tabular">
          {ticks.map((t) => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: `${X(t)}%` }}>
              {t.toFixed(1)}
            </span>
          ))}
        </div>
        <span />
      </div>
    </div>
  );
}
