"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarRange, ChevronDown, GitCompareArrows, X } from "lucide-react";
import type { CourseDetail, Section } from "@/lib/types";
import {
  SERIES,
  aggregate,
  courseSlug,
  courseTitle,
  displayCode,
  displayName,
  fmt,
  groupBy,
  instructorHref,
  num,
  pct,
  shortTerm,
  uniqueTerms,
  unitHref,
} from "@/lib/evals";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { LineChart } from "@/components/charts/line-chart";
import { LikertChart } from "@/components/charts/likert-chart";
import { TipRow } from "@/components/charts/hover-tip";
import { Panel, StatTile } from "@/components/blocks";
import { GradeDistributionPanel, GradeHero, HoursPanel } from "@/components/panels";
import { RankTable, type RankRow } from "@/components/rank-table";
import { SectionsTable } from "@/components/sections-table";
import { CompareView } from "./compare-view";
import { cn } from "@/lib/utils";
import { compareHref } from "@/lib/compare";

export function CourseView({ course }: { course: CourseDetail }) {
  const all = course.sections;
  const terms = useMemo(() => uniqueTerms(all), [all]);

  // Instructors ordered by number of sections; color follows the instructor, not their rank.
  const instructors = useMemo(() => {
    const g = groupBy(all, (s) => s.instructor.id);
    return [...g.entries()]
      .map(([id, secs]) => ({ id, name: secs[0].instructor.name, sections: secs }))
      .sort((a, b) => b.sections.length - a.sections.length || a.name.localeCompare(b.name));
  }, [all]);
  const colorOf = useMemo(() => {
    const m = new Map<number, string>();
    instructors.forEach((ins, i) => m.set(ins.id, SERIES[i % SERIES.length]));
    return m;
  }, [instructors]);

  const [selIns, setSelIns] = useState<Set<string>>(new Set());
  const [selTerms, setSelTerms] = useState<Set<number>>(new Set());
  const [tab, setTab] = useState("overview");

  const inTerms = (s: Section) => !selTerms.size || selTerms.has(s.term.id);
  const filtered = useMemo(
    () => all.filter((s) => inTerms(s) && (!selIns.size || selIns.has(String(s.instructor.id)))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, selIns, selTerms],
  );
  const base = useMemo(() => aggregate(all), [all]);
  const agg = useMemo(() => aggregate(filtered), [filtered]);
  const isFiltered = selIns.size > 0 || selTerms.size > 0;
  const d = (a: number | null, b: number | null) => (isFiltered && a != null && b != null ? a - b : null);

  const toggleIns = (key: string) =>
    setSelIns((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // Instructor table respects the term filter only, so you can compare everyone in a term.
  const rankRows: RankRow[] = useMemo(
    () =>
      instructors
        .map((ins) => {
          const secs = ins.sections.filter(inTerms);
          const a = aggregate(secs);
          return {
            key: String(ins.id),
            label: displayName(ins.name),
            name: displayName(ins.name),
            sub: `${ins.name} · ${[...new Set(secs.map((s) => shortTerm(s.term.name)))].slice(-4).join(", ")}`,
            color: colorOf.get(ins.id),
            href: instructorHref(ins.id),
            agg: a,
            shared: secs.some((s) => s.gradeGroupInstructors > 1),
          };
        })
        .filter((r) => r.agg.sections > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [instructors, selTerms, colorOf],
  );

  // GPA over time for the current selection.
  const byTerm = useMemo(() => {
    const g = groupBy(filtered, (s) => s.term.id);
    return terms.map((t) => aggregate(g.get(t.id) ?? []));
  }, [filtered, terms]);

  // "By instructor" grade comparison: selected instructors, else top 4 by sections.
  const groupSeries = useMemo(() => {
    const list = selIns.size ? instructors.filter((i) => selIns.has(String(i.id))) : instructors.slice(0, 4);
    return list
      .map((ins) => ({
        name: displayName(ins.name),
        color: colorOf.get(ins.id)!,
        values: aggregate(ins.sections.filter(inTerms)).actualGrades,
      }))
      .filter((s) => s.values.some((v) => v > 0))
      .slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instructors, selIns, selTerms, colorOf]);

  const code = displayCode(course.code);
  const title = courseTitle(course.name);
  const selectionLabel = isFiltered
    ? [
        selIns.size ? instructors.filter((i) => selIns.has(String(i.id))).map((i) => displayName(i.name)).join(", ") : null,
        selTerms.size ? terms.filter((t) => selTerms.has(t.id)).map((t) => shortTerm(t.name)).join(", ") : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : `All ${code} sections`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Link href="/departments" className="hover:text-foreground">
            Departments
          </Link>
          <span>/</span>
          <Link href={unitHref(course.unit.id)} className="truncate hover:text-foreground">
            {course.unit.name}
          </Link>
        </nav>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              <span className="text-brand">{code}</span> {title}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {num(base.sections)} sections · {instructors.length} instructor{instructors.length === 1 ? "" : "s"} ·{" "}
              {num(base.enrollment)} students · {terms[0]?.name} – {terms.at(-1)?.name}
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="rounded-full">
            <Link
              href={compareHref([
                { slug: courseSlug(course.code) },
                // Carry a single selected instructor along so it can be compared elsewhere.
                ...(selIns.size === 1 ? [{ slug: courseSlug(course.code), instructor: Number([...selIns][0]) }] : []),
              ])}
            >
              <GitCompareArrows />
              Compare with other courses
            </Link>
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="compare" disabled={instructors.length < 2}>
              Compare instructors
            </TabsTrigger>
            <TabsTrigger value="sections">
              All sections <span className="ml-1 text-muted-foreground tabular">{all.length}</span>
            </TabsTrigger>
          </TabsList>
          {tab === "overview" && (
            <FilterBar
              terms={terms}
              sectionsPerTerm={groupBy(all, (s) => s.term.id)}
              selTerms={selTerms}
              setSelTerms={setSelTerms}
              selIns={selIns}
              instructors={instructors}
              colorOf={colorOf}
              onRemoveIns={toggleIns}
              onClear={() => {
                setSelIns(new Set());
                setSelTerms(new Set());
              }}
            />
          )}
        </div>

        <TabsContent value="overview" className="mt-5 space-y-4">
          <GradeHero
            agg={agg}
            title={selectionLabel}
            delta={d(agg.gpa, base.gpa)}
            baselineLabel={`vs all ${code} sections (${fmt(base.gpa)})`}
          />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="Expected GPA"
              value={fmt(agg.expectedGpa)}
              delta={d(agg.expectedGpa, base.expectedGpa)}
              sub={agg.gpa != null && agg.expectedGpa != null ? `${agg.gpa - agg.expectedGpa >= 0 ? "+" : ""}${(agg.gpa - agg.expectedGpa).toFixed(2)} received vs expected` : undefined}
              hint="What survey respondents said they expected to get. Compare it to the GPA actually received."
            />
            <StatTile
              label="Hours / week"
              value={fmt(agg.avgHours, 1)}
              delta={d(agg.avgHours, base.avgHours)}
              deltaGoodWhenUp={null}
              sub="outside of class"
              hint="Estimated from bucketed responses (0–1, 2–3, … 20+) using bucket midpoints."
            />
            <StatTile
              label="Overall rating"
              value={
                <>
                  {fmt(agg.rating)}
                  <span className="text-base font-normal text-muted-foreground"> / 5</span>
                </>
              }
              delta={d(agg.rating, base.rating)}
              sub={`instructor ${fmt(agg.instructorRating)}`}
              hint="Mean of the 11 agree/disagree questions (strongly agree = 5). The instructor score uses the 5 instructor questions."
            />
            <StatTile
              label="Response rate"
              value={pct(agg.enrollment ? agg.responses / agg.enrollment : null)}
              sub={`${num(agg.responses)} of ${num(agg.enrollment)} students`}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <GradeDistributionPanel className="lg:col-span-3" agg={agg} groups={instructors.length > 1 ? groupSeries : undefined} />
            <Panel
              className="lg:col-span-2"
              title="GPA over time"
              description={terms.length > 1 ? "Received vs expected, per term" : "Only one term so far"}
            >
              <LineChart
                xs={terms.map((t) => shortTerm(t.name))}
                xNames={terms.map((t) => t.name)}
                series={[
                  { name: "Received", color: "var(--series-1)", values: byTerm.map((a) => (a.sections ? a.gpa : null)) },
                  { name: "Expected", color: "var(--series-2)", values: byTerm.map((a) => (a.sections ? a.expectedGpa : null)) },
                ]}
                yMin={Math.min(2, ...byTerm.map((a) => a.gpa ?? 4).map((v) => Math.floor(v * 2) / 2))}
                yMax={4}
                height={260}
                extra={(i) => (
                  <>
                    <TipRow label="Sections" value={num(byTerm[i].sections)} />
                    <TipRow label="Students" value={num(byTerm[i].enrollment)} />
                    <TipRow label="Hours / week" value={fmt(byTerm[i].avgHours, 1)} />
                  </>
                )}
                ariaLabel="GPA by term"
              />
              <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-3 rounded bg-[var(--series-1)]" /> Received
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-3 rounded bg-[var(--series-2)]" /> Expected
                </span>
              </div>
            </Panel>
          </div>

          <Panel
            title="Who should you take?"
            description="Every instructor who has taught this course. Click rows to filter the whole page; sort by any column."
            bodyClassName="pt-1"
          >
            <RankTable rows={rankRows} nameHeader="Instructor" selected={selIns} onToggle={toggleIns} />
          </Panel>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Panel
              className="lg:col-span-3"
              title="What students said"
              description={isFiltered ? "Current selection, with difference from the course average" : "All sections · hover any row for the full breakdown"}
            >
              <LikertChart ratings={agg.ratings} baseline={isFiltered ? base.ratings : undefined} baselineLabel={`All ${code}`} />
            </Panel>
            <HoursPanel className="lg:col-span-2" agg={agg} />
          </div>
        </TabsContent>

        <TabsContent value="compare" className="mt-5">
          <CompareView instructors={instructors} colorOf={colorOf} base={base} code={code} />
        </TabsContent>

        <TabsContent value="sections" className="mt-5">
          <Panel>
            <SectionsTable sections={all} context="course" colorFor={(s) => colorOf.get(s.instructor.id)} />
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function FilterBar({
  terms,
  sectionsPerTerm,
  selTerms,
  setSelTerms,
  selIns,
  instructors,
  colorOf,
  onRemoveIns,
  onClear,
}: {
  terms: { id: number; name: string }[];
  sectionsPerTerm: Map<number, Section[]>;
  selTerms: Set<number>;
  setSelTerms: (s: Set<number>) => void;
  selIns: Set<string>;
  instructors: { id: number; name: string }[];
  colorOf: Map<number, string>;
  onRemoveIns: (k: string) => void;
  onClear: () => void;
}) {
  const termLabel = !selTerms.size
    ? "All terms"
    : selTerms.size === 1
      ? terms.find((t) => selTerms.has(t.id))?.name
      : `${selTerms.size} terms`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {instructors
        .filter((i) => selIns.has(String(i.id)))
        .map((i) => (
          <button
            key={i.id}
            type="button"
            onClick={() => onRemoveIns(String(i.id))}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card pr-2 pl-2.5 text-xs font-medium hover:bg-accent"
          >
            <span className="size-2.5 rounded-[3px]" style={{ background: colorOf.get(i.id) }} />
            {displayName(i.name)}
            <X className="size-3.5 text-muted-foreground" />
          </button>
        ))}
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className={cn("h-8 rounded-full", selTerms.size && "border-brand/50 text-brand")}>
            <CalendarRange />
            {termLabel}
            <ChevronDown className="opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 p-1.5">
          <button
            type="button"
            onClick={() => setSelTerms(new Set())}
            className={cn("flex w-full items-center rounded-md px-2.5 py-1.5 text-sm hover:bg-accent", !selTerms.size && "font-medium text-brand")}
          >
            All terms
          </button>
          <div className="my-1 h-px bg-border" />
          {[...terms].reverse().map((t) => {
            const on = selTerms.has(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  const next = new Set(selTerms);
                  if (on) next.delete(t.id);
                  else next.add(t.id);
                  setSelTerms(next);
                }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm hover:bg-accent"
              >
                <span
                  className={cn(
                    "flex size-4 items-center justify-center rounded-[5px] border text-[10px] text-white",
                    on ? "border-transparent bg-brand" : "border-input",
                  )}
                >
                  {on && "✓"}
                </span>
                {t.name}
                <span className="ml-auto text-xs text-muted-foreground tabular">{sectionsPerTerm.get(t.id)?.length ?? 0}</span>
              </button>
            );
          })}
        </PopoverContent>
      </Popover>
      {(selIns.size > 0 || selTerms.size > 0) && (
        <Button variant="ghost" size="sm" className="h-8 rounded-full text-muted-foreground" onClick={onClear}>
          Reset
        </Button>
      )}
    </div>
  );
}
