"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type { Aggregate, InstructorDetail } from "@/lib/types";
import {
  SERIES,
  aggregate,
  courseHref,
  courseTitle,
  displayCode,
  displayName,
  fmt,
  groupBy,
  initials,
  num,
  pct,
  shortTerm,
  uniqueTerms,
  unitHref,
} from "@/lib/evals";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { LineChart } from "@/components/charts/line-chart";
import { LikertChart } from "@/components/charts/likert-chart";
import { TipRow } from "@/components/charts/hover-tip";
import { Panel, StatTile } from "@/components/blocks";
import { GradeDistributionPanel, GradeHero, HoursPanel } from "@/components/panels";
import { RankTable, type RankRow } from "@/components/rank-table";
import { SectionsTable } from "@/components/sections-table";

export function InstructorView({ instructor, campus }: { instructor: InstructorDetail; campus: Aggregate | null }) {
  const all = instructor.sections;
  const terms = useMemo(() => uniqueTerms(all), [all]);
  const courses = useMemo(() => {
    const g = groupBy(all, (s) => s.course.code);
    return [...g.entries()]
      .map(([code, secs]) => ({ code, name: secs[0].course.name, unit: secs[0].course.unit, sections: secs }))
      .sort((a, b) => b.sections.length - a.sections.length || a.code.localeCompare(b.code));
  }, [all]);
  const units = useMemo(() => [...new Map(all.map((s) => [s.course.unit.id, s.course.unit])).values()], [all]);
  const colorOf = useMemo(() => new Map(courses.map((c, i) => [c.code, SERIES[i % SERIES.length]])), [courses]);

  const [sel, setSel] = useState<Set<string>>(new Set());
  const filtered = useMemo(() => (sel.size ? all.filter((s) => sel.has(s.course.code)) : all), [all, sel]);
  const agg = useMemo(() => aggregate(filtered), [filtered]);
  const base = useMemo(() => aggregate(all), [all]);
  const toggle = (k: string) =>
    setSel((p) => {
      const n = new Set(p);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  const byTerm = useMemo(() => {
    const g = groupBy(filtered, (s) => s.term.id);
    return terms.map((t) => aggregate(g.get(t.id) ?? []));
  }, [filtered, terms]);

  const rows: RankRow[] = courses.map((c) => ({
    key: c.code,
    label: displayCode(c.code),
    name: (
      <>
        {displayCode(c.code)} <span className="font-normal text-muted-foreground">{courseTitle(c.name)}</span>
      </>
    ),
    sub: `${[...new Set(c.sections.map((s) => shortTerm(s.term.name)))].join(", ")}`,
    color: colorOf.get(c.code),
    href: courseHref(c.code),
    agg: aggregate(c.sections),
    shared: c.sections.some((s) => s.gradeGroupInstructors > 1),
  }));

  const groups = (sel.size ? courses.filter((c) => sel.has(c.code)) : courses.slice(0, 4))
    .map((c) => ({ name: displayCode(c.code), color: colorOf.get(c.code)!, values: aggregate(c.sections).actualGrades }))
    .filter((s) => s.values.some((v) => v > 0))
    .slice(0, 8);

  const vsCampus = (a: number | null, b: number | null | undefined) => (a != null && b != null ? a - b : null);
  const sharedCount = all.filter((s) => s.gradeGroupInstructors > 1).length;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <div className="hidden size-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-lg font-semibold text-brand sm:flex">
          {initials(instructor.name)}
        </div>
        <div className="min-w-0">
          <nav className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            <Link href="/instructors" className="hover:text-foreground">
              Instructors
            </Link>
            {units.slice(0, 3).map((u) => (
              <span key={u.id} className="flex items-center gap-1.5">
                <span>/</span>
                <Link href={unitHref(u.id)} className="hover:text-foreground">
                  {u.name}
                </Link>
              </span>
            ))}
          </nav>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{displayName(instructor.name)}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {instructor.name} · {courses.length} course{courses.length === 1 ? "" : "s"} · {num(base.sections)} sections ·{" "}
            {num(base.enrollment)} students · {terms[0]?.name} – {terms.at(-1)?.name}
          </p>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="sections">
              All sections <span className="ml-1 text-muted-foreground tabular">{all.length}</span>
            </TabsTrigger>
          </TabsList>
          {sel.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {[...sel].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => toggle(code)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card pr-2 pl-2.5 text-xs font-medium hover:bg-accent"
                >
                  <span className="size-2.5 rounded-[3px]" style={{ background: colorOf.get(code) }} />
                  {displayCode(code)}
                  <X className="size-3.5 text-muted-foreground" />
                </button>
              ))}
              <Button variant="ghost" size="sm" className="h-8 rounded-full text-muted-foreground" onClick={() => setSel(new Set())}>
                Reset
              </Button>
            </div>
          )}
        </div>

        <TabsContent value="overview" className="mt-5 space-y-4">
          <GradeHero
            agg={agg}
            title={sel.size ? [...sel].map(displayCode).join(", ") : `All courses taught by ${displayName(instructor.name)}`}
            delta={campus ? vsCampus(agg.gpa, campus.gpa) : null}
            baselineLabel={campus ? `vs UCSD-wide average (${fmt(campus.gpa)})` : undefined}
          />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="Expected GPA"
              value={fmt(agg.expectedGpa)}
              delta={vsCampus(agg.expectedGpa, campus?.expectedGpa)}
              sub="vs UCSD avg"
            />
            <StatTile
              label="Hours / week"
              value={fmt(agg.avgHours, 1)}
              delta={vsCampus(agg.avgHours, campus?.avgHours)}
              deltaGoodWhenUp={null}
              sub="vs UCSD avg"
            />
            <StatTile
              label="Instructor rating"
              value={
                <>
                  {fmt(agg.instructorRating)}
                  <span className="text-base font-normal text-muted-foreground"> / 5</span>
                </>
              }
              delta={vsCampus(agg.instructorRating, campus?.instructorRating)}
              sub={`overall ${fmt(agg.rating)}`}
              hint="Mean of the five instructor questions (communication, help, methods, punctuality, environment)."
            />
            <StatTile
              label="Response rate"
              value={pct(agg.enrollment ? agg.responses / agg.enrollment : null)}
              sub={`${num(agg.responses)} of ${num(agg.enrollment)}`}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <GradeDistributionPanel className="lg:col-span-3" agg={agg} groups={courses.length > 1 ? groups : undefined} groupLabel="course" />
            <Panel className="lg:col-span-2" title="GPA over time" description="Across the selected courses, per term">
              <LineChart
                xs={terms.map((t) => shortTerm(t.name))}
                xNames={terms.map((t) => t.name)}
                series={[
                  { name: "Received", color: "var(--series-1)", values: byTerm.map((a) => (a.sections ? a.gpa : null)) },
                  { name: "Expected", color: "var(--series-2)", values: byTerm.map((a) => (a.sections ? a.expectedGpa : null)) },
                ]}
                yMin={Math.min(2, ...byTerm.map((a) => Math.floor((a.gpa ?? 4) * 2) / 2))}
                yMax={4}
                height={260}
                extra={(i) => (
                  <>
                    <TipRow label="Sections" value={num(byTerm[i].sections)} />
                    <TipRow label="Rating" value={fmt(byTerm[i].rating)} />
                  </>
                )}
              />
            </Panel>
          </div>

          <Panel
            title="Courses taught"
            description="Click rows to focus the page on specific courses"
            bodyClassName="pt-1"
          >
            <RankTable rows={rows} nameHeader="Course" selected={sel} onToggle={toggle} defaultSort="sections" />
            {sharedCount > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                {sharedCount} section{sharedCount === 1 ? "" : "s"} have grades reported jointly with other instructors, so those grade
                numbers include other instructors&apos; students.
              </p>
            )}
          </Panel>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Panel
              className="lg:col-span-3"
              title="What students said"
              description={campus ? "Difference shown against the UCSD-wide average" : undefined}
            >
              <LikertChart ratings={agg.ratings} baseline={campus?.ratings} baselineLabel="UCSD average" />
            </Panel>
            <HoursPanel className="lg:col-span-2" agg={agg} />
          </div>
        </TabsContent>

        <TabsContent value="sections" className="mt-5">
          <Panel>
            <SectionsTable sections={all} context="instructor" colorFor={(s) => colorOf.get(s.course.code)} />
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
