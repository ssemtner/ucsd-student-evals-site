"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, ChevronDown, Loader2, Plus, X } from "lucide-react";
import type { Aggregate, CourseDetail, SearchResults } from "@/lib/types";
import {
  ATTENDANCE,
  ATTENDANCE_COLORS,
  GRADES,
  GRADE_NAMES,
  HOURS,
  LIKERT_INKS,
  QUESTIONS,
  SERIES,
  aggregate,
  courseHref,
  courseSlug,
  courseTitle,
  displayCode,
  displayName,
  fmt,
  groupBy,
  likertAgree,
  likertMean,
  num,
  pct,
  shortTerm,
  sortTerms,
} from "@/lib/evals";
import { cn } from "@/lib/utils";
import { MAX_ITEMS, compareHref, serializeItems as serialize, type CompareItem } from "@/lib/compare";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ColumnChart } from "@/components/charts/column-chart";
import { LineChart } from "@/components/charts/line-chart";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { TipDivider, TipRow, TipTitle, useTipProps } from "@/components/charts/hover-tip";
import { GradeBar, Panel } from "@/components/blocks";
import { Segmented } from "@/components/panels";
import { RankTable, type RankRow } from "@/components/rank-table";

const sameItem = (a: CompareItem, b: CompareItem) => a.slug === b.slug && a.instructor === b.instructor;

type Resolved = {
  item: CompareItem;
  course: CourseDetail;
  label: string;
  sub: string;
  color: string;
  agg: Aggregate;
  instructorName?: string;
};

export function CourseCompareView({ items, courses }: { items: CompareItem[]; courses: Record<string, CourseDetail> }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<"percent" | "count">("percent");

  const navigate = (next: CompareItem[]) =>
    startTransition(() => router.replace(compareHref(next), { scroll: false }));

  const resolved: Resolved[] = useMemo(
    () =>
      items.map((item, i) => {
        const course = courses[item.slug];
        const secs = item.instructor ? course.sections.filter((s) => s.instructor.id === item.instructor) : course.sections;
        const insName = item.instructor ? course.sections.find((s) => s.instructor.id === item.instructor)?.instructor.name : undefined;
        const code = displayCode(course.code);
        return {
          item,
          course,
          label: insName ? `${code} · ${displayName(insName)}` : code,
          sub: courseTitle(course.name),
          color: SERIES[i],
          agg: aggregate(secs),
          instructorName: insName,
        };
      }),
    [items, courses],
  );

  const rows: RankRow[] = resolved.map((r) => ({
    key: serialize([r.item]),
    label: r.label,
    name: r.label,
    sub: `${r.sub} · ${r.agg.sections} section${r.agg.sections === 1 ? "" : "s"}`,
    color: r.color,
    href: courseHref(r.course.code),
    agg: r.agg,
  }));

  const terms = useMemo(
    () =>
      sortTerms([
        ...new Map(
          resolved.flatMap((r) =>
            r.course.sections.filter((s) => !r.item.instructor || s.instructor.id === r.item.instructor).map((s) => [s.term.id, s.term] as const),
          ),
        ).values(),
      ]),
    [resolved],
  );
  const byTerm = useMemo(
    () =>
      resolved.map((r) => {
        const g = groupBy(
          r.course.sections.filter((s) => !r.item.instructor || s.instructor.id === r.item.instructor),
          (s) => s.term.id,
        );
        return terms.map((t) => (g.get(t.id) ? aggregate(g.get(t.id)!).gpa : null));
      }),
    [resolved, terms],
  );

  const legend = (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {resolved.map((r) => (
        <span key={r.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: r.color }} />
          {r.label}
        </span>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Compare courses</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Up to {MAX_ITEMS} courses side by side. Narrow any of them to a single instructor. The link is shareable.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {resolved.map((r, i) => (
          <ItemChip
            key={serialize([r.item])}
            r={r}
            onRemove={() => navigate(items.filter((_, j) => j !== i))}
            onInstructor={(id) => {
              const next = items.map((it, j) => (j === i ? { slug: it.slug, instructor: id } : it));
              navigate(next.filter((it, j) => next.findIndex((o) => sameItem(o, it)) === j));
            }}
          />
        ))}
        {items.length < MAX_ITEMS && (
          <AddCourse
            onAdd={(slug) => {
              if (!items.some((i) => i.slug === slug && !i.instructor)) navigate([...items, { slug }]);
            }}
          />
        )}
        {pending && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      </div>

      {resolved.length === 0 ? (
        <EmptyState onPick={(slugs) => navigate(slugs.map((slug) => ({ slug })))} />
      ) : (
        <div className={cn("space-y-4 transition-opacity", pending && "opacity-60")}>
          <Panel title="At a glance" description="Sort by any column" bodyClassName="pt-1">
            <RankTable rows={rows} nameHeader="Course" />
          </Panel>

          <Panel title="Grades received" description="Each course's grades as one bar · hover any segment for the full breakdown">
            <div className="space-y-3">
              {resolved.map((r) => (
                <div key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr_3rem] items-center gap-3 sm:grid-cols-[14rem_1fr_3.5rem]">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: r.color }} />
                    <span className="truncate text-sm font-medium">{r.label}</span>
                  </div>
                  <GradeBar
                    grades={r.agg.actualGrades}
                    variant="tall"
                    title={r.label}
                    subtitle={`GPA ${fmt(r.agg.gpa)} · ${num(r.agg.enrollment)} students`}
                  />
                  <span className="text-right text-lg font-semibold tabular">{fmt(r.agg.gpa)}</span>
                </div>
              ))}
            </div>
          </Panel>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Panel
              title="Grade distribution"
              description="Side by side per letter grade"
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
                series={resolved.map((r) => ({ name: r.label, color: r.color, values: r.agg.actualGrades }))}
                height={260}
              />
              {legend}
            </Panel>
            <Panel title="Hours per week outside class" description={resolved.map((r) => `${r.label} ${fmt(r.agg.avgHours, 1)}h`).join(" · ")}>
              <ColumnChart
                categories={HOURS}
                unit="respondents"
                series={resolved.map((r) => ({ name: r.label, color: r.color, values: r.agg.hours }))}
                height={260}
              />
              {legend}
            </Panel>
          </div>

          <Panel title="Ratings" description="Mean score out of 5 per question · hover a row for every course's numbers">
            <MultiDotPlot items={resolved} />
          </Panel>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Panel className="lg:col-span-3" title="GPA by term" description="Terms where any of these ran">
              <LineChart
                xs={terms.map((t) => shortTerm(t.name))}
                xNames={terms.map((t) => t.name)}
                series={resolved.map((r, i) => ({ name: r.label, color: r.color, values: byTerm[i] }))}
                yMin={Math.min(2, ...byTerm.flat().filter((v): v is number => v != null).map((v) => Math.floor(v * 2) / 2))}
                yMax={4}
                height={260}
              />
              {legend}
            </Panel>
            <Panel className="lg:col-span-2" title="Attendance & engagement" description="How often students attended / engaged">
              <div className="space-y-4">
                {resolved.map((r) => (
                  <div key={r.label}>
                    <div className="mb-1.5 flex items-center gap-2 text-sm">
                      <span className="size-2.5 rounded-[3px]" style={{ background: r.color }} />
                      <span className="truncate font-medium">{r.label}</span>
                    </div>
                    <SegmentedBar
                      values={r.agg.attendance}
                      colors={ATTENDANCE_COLORS}
                      labels={ATTENDANCE}
                      variant="tall"
                      inlineLabels
                      inks={LIKERT_INKS}
                      unit="respondents"
                      title={r.label}
                    />
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}

function ItemChip({ r, onRemove, onInstructor }: { r: Resolved; onRemove: () => void; onInstructor: (id?: number) => void }) {
  const [open, setOpen] = useState(false);
  const instructors = useMemo(() => {
    const g = groupBy(r.course.sections, (s) => s.instructor.id);
    return [...g.entries()]
      .map(([id, secs]) => ({ id, name: secs[0].instructor.name, n: secs.length, gpa: aggregate(secs).gpa }))
      .sort((a, b) => b.n - a.n);
  }, [r.course]);
  return (
    <div className="inline-flex h-9 items-center overflow-hidden rounded-full border bg-card text-sm shadow-xs">
      <span className="ml-3 size-2.5 rounded-[3px]" style={{ background: r.color }} />
      <Link href={courseHref(r.course.code)} className="ml-2 font-semibold hover:text-brand">
        {displayCode(r.course.code)}
      </Link>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" className="ml-1.5 inline-flex h-full items-center gap-1 px-1.5 text-muted-foreground hover:text-foreground">
            {r.instructorName ? displayName(r.instructorName) : "All instructors"}
            <ChevronDown className="size-3.5" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-0">
          <Command>
            <CommandInput placeholder="Filter instructors…" />
            <CommandList>
              <CommandEmpty>No instructors.</CommandEmpty>
              <CommandGroup>
                <CommandItem
                  value="__all"
                  onSelect={() => {
                    setOpen(false);
                    onInstructor(undefined);
                  }}
                >
                  All instructors
                  <span className="ml-auto text-xs text-muted-foreground">{r.course.sections.length} sec</span>
                </CommandItem>
                {instructors.map((i) => (
                  <CommandItem
                    key={i.id}
                    value={`${i.name} ${i.id}`}
                    onSelect={() => {
                      setOpen(false);
                      onInstructor(i.id);
                    }}
                  >
                    {displayName(i.name)}
                    <span className="ml-auto text-xs text-muted-foreground tabular">
                      {fmt(i.gpa)} · {i.n} sec
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <button
        type="button"
        onClick={onRemove}
        className="inline-flex h-full items-center border-l px-2 text-muted-foreground hover:bg-accent hover:text-foreground"
        aria-label={`Remove ${r.label}`}
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

function AddCourse({ onAdd }: { onAdd: (slug: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults["courses"]>([]);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (!open) return;
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((r) => (r.ok ? r.json() : { courses: [] }))
        .then((d: SearchResults) => id === seq.current && setResults(d.courses ?? []))
        .catch(() => {})
        .finally(() => id === seq.current && setLoading(false));
    }, query ? 140 : 0);
    return () => clearTimeout(t);
  }, [query, open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 rounded-full border-dashed">
          <Plus /> Add course
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(92vw,26rem)] p-0">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search a course, e.g. CSE 100" value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty>{loading ? <Loader2 className="mx-auto size-4 animate-spin" /> : "No courses found."}</CommandEmpty>
            <CommandGroup>
              {results.map((c) => (
                <CommandItem
                  key={c.code}
                  value={c.code}
                  onSelect={() => {
                    setOpen(false);
                    setQuery("");
                    onAdd(courseSlug(c.code));
                  }}
                  className="gap-2"
                >
                  <BookOpen className="text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">
                      <span className="font-semibold">{displayCode(c.code)}</span>{" "}
                      <span className="text-muted-foreground">{courseTitle(c.name)}</span>
                    </div>
                  </div>
                  <span className="text-xs font-semibold tabular">{fmt(c.summary.gpa)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

const SUGGESTIONS: [string, string[]][] = [
  ["Intro programming", ["cse-8a", "cse-11", "cse-12"]],
  ["Calculus sequence", ["math-20a", "math-20b", "math-20c"]],
  ["Intro chemistry", ["chem-6a", "chem-6b", "chem-6c"]],
  ["Algorithms vs data structures", ["cse-100", "cse-101"]],
];

function EmptyState({ onPick }: { onPick: (slugs: string[]) => void }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card/50 px-6 py-14 text-center">
      <p className="font-medium">Add a course to start comparing</p>
      <p className="mt-1 text-sm text-muted-foreground">Or try one of these:</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map(([label, slugs]) => (
          <button
            key={label}
            type="button"
            onClick={() => onPick(slugs)}
            className="rounded-full border bg-card px-3.5 py-1.5 text-sm hover:border-brand/40 hover:text-brand"
          >
            {label} <span className="text-muted-foreground">· {slugs.map((s) => s.replace("-", " ").toUpperCase()).join(" / ")}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function MultiDotPlot({ items }: { items: Resolved[] }) {
  const tipProps = useTipProps();
  const rows = QUESTIONS.map((q, qi) => ({
    q,
    vals: items.map((r) => ({ r, mean: likertMean(r.agg.ratings[qi]), agree: likertAgree(r.agg.ratings[qi]) })),
  }));
  const all = rows.flatMap((x) => x.vals.map((v) => v.mean)).filter((v): v is number => v != null);
  const lo = Math.max(1, Math.floor((Math.min(...all, 4) - 0.1) * 2) / 2);
  const X = (v: number) => ((v - lo) / (5 - lo)) * 100;
  const ticks: number[] = [];
  for (let t = lo; t <= 5.001; t += 0.5) ticks.push(t);

  return (
    <div>
      {rows.map(({ q, vals }, i) => {
        const defined = vals.filter((v) => v.mean != null).map((v) => v.mean!);
        const min = Math.min(...defined);
        const max = Math.max(...defined);
        return (
          <div
            key={i}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] items-center gap-3 border-b border-border/60 py-2 last:border-0 hover:bg-accent/40 sm:grid-cols-[16rem_1fr]"
            {...tipProps(() => (
              <>
                <TipTitle>{q.full}</TipTitle>
                {vals.map((v) => (
                  <TipRow key={v.r.label} color={v.r.color} label={v.r.label} value={fmt(v.mean)} sub={pct(v.agree)} />
                ))}
                <TipDivider />
                <div className="text-[11px] text-muted-foreground">mean (1–5) · % agree</div>
              </>
            ))}
          >
            <span className="truncate text-[13px]">{q.short}</span>
            <div className="relative h-4">
              <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
              {defined.length > 1 && (
                <span className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-foreground/20" style={{ left: `${X(min)}%`, width: `${X(max) - X(min)}%` }} />
              )}
              {vals.map((v) =>
                v.mean == null ? null : (
                  <span
                    key={v.r.label}
                    className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card"
                    style={{ left: `${X(v.mean)}%`, background: v.r.color }}
                  />
                ),
              )}
            </div>
          </div>
        );
      })}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-3 pt-1.5 sm:grid-cols-[16rem_1fr]">
        <span />
        <div className="relative h-4 text-[11px] text-muted-foreground tabular">
          {ticks.map((t) => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: `${X(t)}%` }}>
              {t.toFixed(1)}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {items.map((r) => (
          <span key={r.label} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: r.color }} />
            {r.label}
          </span>
        ))}
      </div>
    </div>
  );
}
