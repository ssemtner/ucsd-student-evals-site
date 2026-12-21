"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { Aggregate, CourseSummary, UnitDetail } from "@/lib/types";
import {
  courseHref,
  courseTitle,
  displayCode,
  displayName,
  fmt,
  instructorHref,
  num,
  pct,
  shortTerm,
} from "@/lib/evals";
import { Input } from "@/components/ui/input";
import { ScatterChart } from "@/components/charts/scatter-chart";
import { TipDivider, TipRow, TipTitle } from "@/components/charts/hover-tip";
import { GradeBar, Panel, StatTile } from "@/components/blocks";
import { GradeDistributionPanel, GradeHero, HoursPanel, Segmented } from "@/components/panels";
import { LikertChart } from "@/components/charts/likert-chart";
import { RankTable, type RankRow } from "@/components/rank-table";

type Level = "all" | "lower" | "upper" | "grad";

function levelOf(code: string): Exclude<Level, "all"> {
  const n = parseInt(code.split("|")[1] ?? "0", 10);
  return n >= 200 ? "grad" : n >= 100 ? "upper" : "lower";
}

export function DepartmentView({ unit, campus }: { unit: UnitDetail; campus: Aggregate | null }) {
  const [level, setLevel] = useState<Level>("all");
  const [query, setQuery] = useState("");
  const agg = unit.summary;

  const levels = useMemo(() => {
    const c = { lower: 0, upper: 0, grad: 0 };
    unit.courses.forEach((x) => c[levelOf(x.code)]++);
    return c;
  }, [unit.courses]);

  const courses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return unit.courses.filter(
      (c) => (level === "all" || levelOf(c.code) === level) && (!q || c.name.toLowerCase().includes(q) || displayCode(c.code).toLowerCase().includes(q)),
    );
  }, [unit.courses, level, query]);

  const rows: RankRow[] = courses.map((c) => ({
    key: c.code,
    label: displayCode(c.code),
    name: (
      <>
        {displayCode(c.code)} <span className="font-normal text-muted-foreground">{courseTitle(c.name)}</span>
      </>
    ),
    sub: `${c.instructors} instructor${c.instructors === 1 ? "" : "s"}`,
    href: courseHref(c.code),
    agg: c.summary,
  }));

  const insRows: RankRow[] = unit.instructors.map((i) => ({
    key: String(i.id),
    label: displayName(i.name),
    name: displayName(i.name),
    sub: `${i.courses} course${i.courses === 1 ? "" : "s"} in ${unit.name}`,
    href: instructorHref(i.id),
    agg: i.summary,
  }));

  const points = courses
    .filter((c) => c.summary.gpa != null && c.summary.avgHours != null)
    .map((c) => ({
      id: c.code,
      x: c.summary.avgHours!,
      y: c.summary.gpa!,
      size: c.summary.enrollment,
      href: courseHref(c.code),
      tip: <CourseTip c={c} />,
    }));
  const xMax = Math.max(10, Math.ceil(Math.max(...points.map((p) => p.x), 0) / 2) * 2);
  const yMin = Math.min(2.5, Math.floor(Math.min(...points.map((p) => p.y), 4) * 2) / 2);
  const d = (a: number | null, b: number | null | undefined) => (a != null && b != null ? a - b : null);

  return (
    <div className="space-y-6">
      <div>
        <nav className="text-sm text-muted-foreground">
          <Link href="/departments" className="hover:text-foreground">
            Departments
          </Link>
        </nav>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{unit.name}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {unit.courses.length} courses · {unit.instructors.length} instructors · {num(agg.sections)} sections ·{" "}
          {num(agg.enrollment)} students
          {agg.firstTerm && agg.lastTerm ? ` · ${shortTerm(agg.firstTerm.name)} – ${shortTerm(agg.lastTerm.name)}` : ""}
        </p>
      </div>

      <GradeHero
        agg={agg}
        title={`All ${unit.name} courses`}
        delta={campus ? d(agg.gpa, campus.gpa) : null}
        baselineLabel={campus ? `vs UCSD-wide (${fmt(campus.gpa)})` : undefined}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Expected GPA" value={fmt(agg.expectedGpa)} delta={d(agg.expectedGpa, campus?.expectedGpa)} sub="vs UCSD avg" />
        <StatTile label="Hours / week" value={fmt(agg.avgHours, 1)} delta={d(agg.avgHours, campus?.avgHours)} deltaGoodWhenUp={null} sub="vs UCSD avg" />
        <StatTile label="Overall rating" value={fmt(agg.rating)} delta={d(agg.rating, campus?.rating)} sub="vs UCSD avg" />
        <StatTile label="Response rate" value={pct(agg.enrollment ? agg.responses / agg.enrollment : null)} sub={`${num(agg.responses)} responses`} />
      </div>

      <Panel
        title="Every course at a glance"
        description="GPA received vs. weekly workload. Bubble size = students. Hover for details, click to open."
        actions={
          <Segmented
            value={level}
            onChange={setLevel}
            options={[
              { value: "all", label: `All ${unit.courses.length}` },
              ...(levels.lower ? [{ value: "lower" as Level, label: `Lower ${levels.lower}` }] : []),
              ...(levels.upper ? [{ value: "upper" as Level, label: `Upper ${levels.upper}` }] : []),
              ...(levels.grad ? [{ value: "grad" as Level, label: `Grad ${levels.grad}` }] : []),
            ]}
          />
        }
      >
        <ScatterChart
          points={points}
          xLabel="Average hours per week outside class →"
          yLabel="Average GPA received →"
          xDomain={[0, xMax]}
          yDomain={[yMin, 4]}
          yFormat={(v) => v.toFixed(1)}
          height={360}
        />
      </Panel>

      <Panel
        title="Courses"
        description="Sort by any column. Click a course to open it."
        actions={
          <div className="relative w-56">
            <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter courses…" className="h-8 pl-8" />
          </div>
        }
        bodyClassName="pt-1"
      >
        <RankTable rows={rows} nameHeader="Course" defaultSort="sections" linkRows initialLimit={25} emptyText="No courses match." />
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <GradeDistributionPanel className="lg:col-span-3" agg={agg} />
        <HoursPanel className="lg:col-span-2" agg={agg} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3" title="What students said" description={campus ? "Difference from the UCSD-wide average" : undefined}>
          <LikertChart ratings={agg.ratings} baseline={campus?.ratings} baselineLabel="UCSD average" />
        </Panel>
        <Panel className="lg:col-span-2" title="Instructors" description="Most sections taught in this department" bodyClassName="pt-1">
          <CompactInstructorList rows={insRows} />
        </Panel>
      </div>

      <Panel title="All instructors" description="Within this department only" bodyClassName="pt-1">
        <RankTable rows={insRows} nameHeader="Instructor" defaultSort="sections" linkRows initialLimit={15} />
      </Panel>
    </div>
  );
}

function CompactInstructorList({ rows }: { rows: RankRow[] }) {
  return (
    <ul className="divide-y">
      {rows.slice(0, 10).map((r) => (
        <li key={r.key}>
          <Link href={r.href!} className="flex items-center gap-3 rounded-md py-2 hover:bg-accent/50">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{r.name}</div>
              <div className="truncate text-xs text-muted-foreground">{r.agg.sections} sections</div>
            </div>
            <GradeBar grades={r.agg.actualGrades} className="w-24" title={r.label} subtitle={`GPA ${fmt(r.agg.gpa)}`} />
            <span className="w-10 text-right text-sm font-semibold tabular">{fmt(r.agg.gpa)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CourseTip({ c }: { c: CourseSummary }) {
  const s = c.summary;
  return (
    <>
      <TipTitle sub={courseTitle(c.name)}>{displayCode(c.code)}</TipTitle>
      <GradeBar grades={s.actualGrades} className="my-2" />
      <TipRow label="GPA received" value={fmt(s.gpa)} strong />
      <TipRow label="GPA expected" value={fmt(s.expectedGpa)} />
      <TipRow label="Hours / week" value={fmt(s.avgHours, 1)} />
      <TipRow label="Rating" value={fmt(s.rating)} />
      <TipDivider />
      <TipRow label="Sections" value={num(s.sections)} />
      <TipRow label="Students" value={num(s.enrollment)} />
      <TipRow label="Instructors" value={num(c.instructors)} />
    </>
  );
}
