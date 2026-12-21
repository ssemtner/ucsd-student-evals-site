"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import type { CourseDetail } from "@/lib/types";
import {
  GRADE_COLORS,
  GRADE_INKS,
  GRADE_NAMES,
  courseHref,
  courseTitle,
  displayCode,
  displayName,
  fmt,
  groupBy,
  num,
  pct,
  shortTerm,
  sum,
} from "@/lib/evals";
import {
  GRADE_OPTIONS,
  difficultyTier,
  gradeBucket,
  gradePoints,
  isLetter,
  ordinal,
  termFromKey,
  type ClassResult,
  type Entry,
  type Grade,
} from "@/lib/transcript";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GradeBar } from "@/components/blocks";
import { CoursePicker } from "@/components/course-picker";

type CourseState = CourseDetail | "missing" | undefined;
const ANY = "__any";
const NO_TERM = "__none";

type Props = {
  entries: Entry[];
  courses: Record<string, CourseState>;
  results: Map<string, ClassResult>;
  onChange: (id: string, patch: Partial<Entry>) => void;
  onRemove: (id: string) => void;
  onAdd: (code: string, term?: string) => void;
  highlight?: string | null;
};

/** Your classes grouped into one card per quarter, newest first, like TritonLink's academic history. */
export function QuarterCards({ entries, courses, results, onChange, onRemove, onAdd, highlight }: Props) {
  const quarters = useMemo(() => {
    const g = groupBy(entries, (e) => e.term ?? NO_TERM);
    return [...g.entries()]
      .map(([key, list]) => ({ key, list, ...(key === NO_TERM ? { name: "No quarter set", order: -1 } : termFromKey(key)) }))
      .sort((a, b) => b.order - a.order);
  }, [entries]);
  const allTermKeys = useMemo(() => [...new Set(entries.map((e) => e.term).filter((t): t is string => !!t))], [entries]);

  return (
    <div className="space-y-4">
      {quarters.map((q) => (
        <QuarterCard
          key={q.key}
          termKey={q.key === NO_TERM ? undefined : q.key}
          name={q.name}
          list={q.list}
          courses={courses}
          results={results}
          onChange={onChange}
          onRemove={onRemove}
          onAdd={onAdd}
          highlight={highlight}
          allTermKeys={allTermKeys}
        />
      ))}
    </div>
  );
}

function QuarterCard({
  termKey,
  name,
  list,
  courses,
  results,
  onChange,
  onRemove,
  onAdd,
  highlight,
  allTermKeys,
}: Omit<Props, "entries"> & { termKey?: string; name: string; list: Entry[]; allTermKeys: string[] }) {
  const units = sum(list.map((e) => e.units));
  const letter = list.filter((e) => isLetter(e.grade));
  const gpa = letter.length ? sum(letter.map((e) => gradePoints(e.grade)! * e.units)) / sum(letter.map((e) => e.units)) : null;
  const rs = list.map((e) => results.get(e.id)).filter((r): r is ClassResult => !!r);
  const compared = rs.filter((r) => r.points != null && r.classGpa != null);
  const cu = sum(compared.map((r) => r.entry.units));
  const typical = cu ? sum(compared.map((r) => r.classGpa! * r.entry.units)) / cu : null;
  const harder = rs.filter((r) => r.harderThan != null);
  const hu = sum(harder.map((r) => r.entry.units));
  const harderThan = hu ? sum(harder.map((r) => r.harderThan! * r.entry.units)) / hu : null;
  const hours = sum(rs.map((r) => r.hours ?? 0));

  const sorted = [...list].sort((a, b) => a.slug.localeCompare(b.slug, undefined, { numeric: true }));

  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-xs">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b bg-muted/30 px-5 py-3.5">
        <div className="min-w-0">
          <h3 className="font-semibold tracking-tight">{name}</h3>
          <div className="text-xs text-muted-foreground">
            {list.length} class{list.length === 1 ? "" : "es"} · {num(units)} units
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <Metric label="GPA" value={fmt(gpa)} strong />
          {typical != null && (
            <Metric
              label="Typical"
              value={fmt(typical)}
              title="What a typical student got in the same classes (classes with SET data)"
            />
          )}
          {hours > 0 && <Metric label="Hrs/wk" value={Math.round(hours)} title="Total reported hours per week outside class" />}
          {harderThan != null && <DifficultyBadge harderThan={harderThan} />}
          {termKey && (
            <CoursePicker onPick={(c) => onAdd(c.code, termKey)} align="end">
              <Button size="sm" variant="ghost" className="h-8 text-muted-foreground">
                <Plus /> Add
              </Button>
            </CoursePicker>
          )}
        </div>
      </header>
      <ul className="divide-y">
        {sorted.map((e) => (
          <ClassRow
            key={e.id}
            entry={e}
            course={courses[e.slug]}
            r={results.get(e.id)}
            onChange={onChange}
            onRemove={onRemove}
            highlighted={highlight === e.id}
            allTermKeys={allTermKeys}
          />
        ))}
      </ul>
    </section>
  );
}

function Metric({ label, value, strong, title }: { label: string; value: React.ReactNode; strong?: boolean; title?: string }) {
  return (
    <span className="flex items-baseline gap-1.5" title={title}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn("tabular", strong ? "text-base font-semibold" : "font-medium")}>{value}</span>
    </span>
  );
}

function GradeChip({ grade }: { grade: Grade }) {
  const b = gradeBucket(grade);
  return (
    <span
      className="inline-flex h-8 w-11 shrink-0 items-center justify-center rounded-lg text-sm font-bold"
      style={{ background: GRADE_COLORS[b], color: GRADE_INKS[b] }}
      title={`${GRADE_NAMES[b]} (${grade})`}
    >
      {grade}
    </span>
  );
}

function ClassRow({
  entry: e,
  course,
  r,
  onChange,
  onRemove,
  highlighted,
  allTermKeys,
}: {
  entry: Entry;
  course: CourseState;
  r?: ClassResult;
  onChange: Props["onChange"];
  onRemove: Props["onRemove"];
  highlighted: boolean;
  allTermKeys: string[];
}) {
  const [open, setOpen] = useState(highlighted);
  const label = e.slug.toUpperCase().replace("-", " ");
  const missing = course === "missing";
  const loaded = course && course !== "missing" ? course : null;

  return (
    <li className={cn("transition-colors", highlighted && "bg-brand-soft")}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 text-left hover:bg-accent/40 sm:grid-cols-[auto_minmax(0,1.1fr)_minmax(8rem,1fr)_auto]"
          >
            <GradeChip grade={e.grade} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 truncate">
                <span className="font-semibold">{loaded ? displayCode(loaded.code) : label}</span>
                <span className="truncate text-sm text-muted-foreground">
                  {loaded ? courseTitle(loaded.name) : ""}
                </span>
              </div>
              <div className="truncate text-xs text-muted-foreground">
                {!course ? (
                  <span className="inline-flex items-center gap-1">
                    <Loader2 className="size-3 animate-spin" /> loading
                  </span>
                ) : missing ? (
                  "No published SET data · counts toward GPA only"
                ) : (
                  <>
                    {num(e.units)} units
                    {r?.instructorName ? ` · ${displayName(r.instructorName)}` : ""}
                    {r ? ` · vs ${r.scope === "all sections" ? "all sections" : r.scope}` : ""}
                  </>
                )}
              </div>
            </div>
            <div className="col-span-3 sm:col-span-1">{r ? <YouBar r={r} /> : null}</div>
            <div className="col-start-3 row-start-1 flex items-center justify-end gap-4 sm:col-start-4">
              {/* Fixed-width columns so bars line up whether or not a class has a percentile (P/NP). */}
              <div className="w-16 text-right">
                {r?.percentile != null && (
                  <>
                  <div
                    className={cn(
                      "text-sm font-semibold tabular",
                      r.percentile >= 0.5 ? "text-emerald-600 dark:text-emerald-400" : "text-orange-600 dark:text-orange-400",
                    )}
                  >
                    {ordinal(r.percentile)}
                  </div>
                  <div className="text-[11px] text-muted-foreground">percentile</div>
                  </>
                )}
              </div>
              <div className="hidden w-14 text-right md:block">
                {r?.classGpa != null && (
                  <>
                    <div className="text-sm font-medium tabular">{fmt(r.classGpa)}</div>
                    <div className="text-[11px] text-muted-foreground">class avg</div>
                  </>
                )}
              </div>
              <span className="hidden w-[4.75rem] justify-end lg:flex">
                {r?.harderThan != null && <DifficultyBadge harderThan={r.harderThan} />}
              </span>
              <Pencil className="size-3.5 text-muted-foreground/60" />
            </div>
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80">
          <ClassEditor entry={e} course={loaded} onChange={onChange} onRemove={onRemove} allTermKeys={allTermKeys} close={() => setOpen(false)} />
        </PopoverContent>
      </Popover>
    </li>
  );
}

function ClassEditor({
  entry: e,
  course,
  onChange,
  onRemove,
  allTermKeys,
  close,
}: {
  entry: Entry;
  course: CourseDetail | null;
  onChange: Props["onChange"];
  onRemove: Props["onRemove"];
  allTermKeys: string[];
  close: () => void;
}) {
  // Quarter options: your own quarters + every quarter this course ran, newest first.
  const termOptions = useMemo(() => {
    const keys = new Set(allTermKeys);
    course?.sections.forEach((s) => keys.add(shortTerm(s.term.name)));
    if (e.term) keys.add(e.term);
    return [...keys].map((k) => ({ key: k, ...termFromKey(k) })).sort((a, b) => b.order - a.order);
  }, [allTermKeys, course, e.term]);
  const courseTerms = useMemo(() => new Set(course?.sections.map((s) => shortTerm(s.term.name))), [course]);

  const instructors = useMemo(() => {
    if (!course) return [];
    const inTerm = e.term ? course.sections.filter((s) => shortTerm(s.term.name) === e.term) : [];
    const pool = inTerm.length ? inTerm : course.sections;
    return [...groupBy(pool, (s) => s.instructor.id).values()].map((secs) => secs[0].instructor).sort((a, b) => a.name.localeCompare(b.name));
  }, [course, e.term]);

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold">{course ? displayCode(course.code) : e.slug.toUpperCase().replace("-", " ")}</div>
          {course && <div className="truncate text-xs text-muted-foreground">{courseTitle(course.name)}</div>}
        </div>
        {course && (
          <Link href={courseHref(course.code)} className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-brand hover:underline">
            Course <ArrowUpRight className="size-3" />
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Grade</Label>
          <Select value={e.grade} onValueChange={(v) => onChange(e.id, { grade: v as Grade })}>
            <SelectTrigger className="w-full font-semibold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GRADE_OPTIONS.map((g) => (
                <SelectItem key={g} value={g}>
                  {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Units</Label>
          <Input
            type="number"
            min={0.5}
            max={12}
            step={0.5}
            value={e.units}
            onChange={(ev) => {
              const v = Number(ev.target.value);
              if (v > 0 && v <= 12) onChange(e.id, { units: v });
            }}
            className="tabular"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Quarter</Label>
        <Select value={e.term ?? ANY} onValueChange={(v) => onChange(e.id, { term: v === ANY ? undefined : v, instructorId: undefined })}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>No quarter</SelectItem>
            {termOptions.map((t) => (
              <SelectItem key={t.key} value={t.key}>
                {t.name}
                {course && !courseTerms.has(t.key) && <span className="text-muted-foreground"> · no data</span>}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {course && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Instructor</Label>
          <Select value={e.instructorId ? String(e.instructorId) : ANY} onValueChange={(v) => onChange(e.id, { instructorId: v === ANY ? undefined : Number(v) })}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Any instructor</SelectItem>
              {instructors.map((i) => (
                <SelectItem key={i.id} value={String(i.id)}>
                  {displayName(i.name)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Pick your quarter and instructor to compare against that exact offering.
          </p>
        </div>
      )}
      <div className="flex justify-between pt-1">
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive hover:text-destructive"
          onClick={() => {
            close();
            onRemove(e.id);
          }}
        >
          <Trash2 /> Remove
        </Button>
        <Button size="sm" onClick={close}>
          Done
        </Button>
      </div>
    </div>
  );
}

export function DifficultyBadge({ harderThan, className }: { harderThan: number; className?: string }) {
  const t = difficultyTier(harderThan);
  return (
    <span
      className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", t.bg, t.tone, className)}
      title={`Harder than ${pct(harderThan)} of UCSD classes (by average GPA, weighted by students)`}
    >
      {t.label}
    </span>
  );
}

/** The class's grade distribution with a marker where your grade falls. */
export function YouBar({ r }: { r: ClassResult }) {
  const g = r.agg.actualGrades;
  const total = sum(g);
  const b = gradeBucket(r.entry.grade);
  const pos = total ? (sum(g.slice(0, b)) + g[b] / 2) / total : null;
  const scopeLabel =
    r.scope === "all sections" ? "all sections" : [r.instructorName && displayName(r.instructorName), r.termName].filter(Boolean).join(" · ");
  return (
    <div className="relative pt-2.5">
      {pos != null && (
        <span
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 text-[10px] leading-none text-foreground"
          style={{ left: `${Math.min(98, Math.max(2, pos * 100))}%` }}
          aria-hidden
        >
          ▼
        </span>
      )}
      <GradeBar
        grades={g}
        title={`${r.code} · ${scopeLabel}`}
        subtitle={`You got ${r.entry.grade}${r.percentile != null ? ` · ${ordinal(r.percentile)} percentile` : ""}`}
      />
      <span className="sr-only">Your grade: {GRADE_NAMES[b]}</span>
    </div>
  );
}
