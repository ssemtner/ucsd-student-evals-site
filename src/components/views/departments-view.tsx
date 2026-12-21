"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { UnitSummary } from "@/lib/types";
import { fmt, num, unitHref } from "@/lib/evals";
import { Input } from "@/components/ui/input";
import { ScatterChart } from "@/components/charts/scatter-chart";
import { TipDivider, TipRow, TipTitle } from "@/components/charts/hover-tip";
import { GradeBar, Panel } from "@/components/blocks";
import { Segmented } from "@/components/panels";

type SortKey = "name" | "gpa" | "hours" | "rating" | "size";

export function DepartmentsView({ units }: { units: UnitSummary[] }) {
  const [sort, setSort] = useState<SortKey>("size");
  const [query, setQuery] = useState("");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const f = units.filter((u) => !q || u.name.toLowerCase().includes(q));
    const v = (u: UnitSummary) =>
      sort === "gpa" ? u.summary.gpa ?? 0 : sort === "hours" ? u.summary.avgHours ?? 0 : sort === "rating" ? u.summary.rating ?? 0 : u.summary.sections;
    return sort === "name" ? [...f].sort((a, b) => a.name.localeCompare(b.name)) : [...f].sort((a, b) => v(b) - v(a));
  }, [units, sort, query]);

  const points = units
    .filter((u) => u.summary.gpa != null && u.summary.avgHours != null && u.summary.sections >= 10)
    .map((u) => ({
      id: String(u.id),
      x: u.summary.avgHours!,
      y: u.summary.gpa!,
      size: u.summary.enrollment,
      href: unitHref(u.id),
      tip: (
        <>
          <TipTitle>{u.name}</TipTitle>
          <GradeBar grades={u.summary.actualGrades} className="my-2" />
          <TipRow label="GPA received" value={fmt(u.summary.gpa)} strong />
          <TipRow label="Hours / week" value={fmt(u.summary.avgHours, 1)} />
          <TipRow label="Rating" value={fmt(u.summary.rating)} />
          <TipDivider />
          <TipRow label="Courses" value={num(u.courses)} />
          <TipRow label="Sections" value={num(u.summary.sections)} />
        </>
      ),
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Departments</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{units.length} departments and programs with SET data.</p>
      </div>

      <Panel title="Departments compared" description="GPA received vs. weekly workload · bubble size = students · click to open">
        <ScatterChart
          points={points}
          xLabel="Average hours per week outside class →"
          yLabel="Average GPA received →"
          xDomain={[0, Math.max(10, Math.ceil(Math.max(...points.map((p) => p.x)) / 2) * 2)]}
          yDomain={[Math.min(2.5, Math.floor(Math.min(...points.map((p) => p.y)) * 4) / 4), 4]}
          yFormat={(v) => v.toFixed(2)}
          height={380}
        />
      </Panel>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter departments…" className="pl-8" />
        </div>
        <Segmented
          value={sort}
          onChange={setSort}
          options={[
            { value: "size", label: "Largest" },
            { value: "gpa", label: "Highest GPA" },
            { value: "hours", label: "Most hours" },
            { value: "rating", label: "Top rated" },
            { value: "name", label: "A–Z" },
          ]}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((u) => (
          <Link
            key={u.id}
            href={unitHref(u.id)}
            className="group rounded-2xl border bg-card p-4 shadow-xs transition-colors hover:border-brand/40"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-medium group-hover:text-brand">{u.name}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {u.courses} courses · {num(u.summary.sections)} sections
                </div>
              </div>
              <div className="text-right">
                <div className="text-lg leading-none font-semibold tabular">{fmt(u.summary.gpa)}</div>
                <div className="mt-1 text-[11px] text-muted-foreground">GPA</div>
              </div>
            </div>
            <GradeBar grades={u.summary.actualGrades} className="mt-3" title={u.name} subtitle={`GPA ${fmt(u.summary.gpa)}`} />
            <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
              <span>
                <b className="font-medium text-foreground tabular">{fmt(u.summary.avgHours, 1)}</b> hrs/wk
              </span>
              <span>
                <b className="font-medium text-foreground tabular">{fmt(u.summary.rating)}</b> rating
              </span>
              <span>
                <b className="font-medium text-foreground tabular">{num(u.instructors)}</b> instructors
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
