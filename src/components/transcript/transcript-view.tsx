"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  ClipboardPaste,
  Dumbbell,
  Flame,
  Hourglass,
  Lock,
  Mountain,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import type { CourseDetail } from "@/lib/types";
import { GRADES, GRADE_NAMES, courseHref, courseSlug, courseTitle, fmt, num, pct, shortTerm } from "@/lib/evals";
import {
  SAMPLE_TRANSCRIPT,
  analyzeClass,
  campusIndex,
  difficultyTier,
  loadEntries,
  newId,
  parseTranscript,
  saveEntries,
  summarize,
  type CampusRow,
  type ClassResult,
  type Entry,
  type ParsedLine,
  ordinal,
} from "@/lib/transcript";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { ColumnChart } from "@/components/charts/column-chart";
import { LineChart } from "@/components/charts/line-chart";
import { ScatterChart } from "@/components/charts/scatter-chart";
import { TipDivider, TipRow, TipTitle } from "@/components/charts/hover-tip";
import { GradeBar, InfoHint, Panel } from "@/components/blocks";
import { CoursePicker } from "@/components/course-picker";
import { DifficultyBadge, QuarterCards } from "./quarter-cards";
import { PasteDialog } from "./paste-dialog";
import { ShareDialog } from "./share-dialog";

type CourseState = CourseDetail | "missing" | undefined;

export function TranscriptView() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [courses, setCourses] = useState<Record<string, CourseState>>({});
  const [campusRows, setCampusRows] = useState<CampusRow[] | null>(null);
  const [tab, setTab] = useState("insights");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);

  // Load saved classes (browser only) and the campus index.
  useEffect(() => {
    setEntries(loadEntries());
    setHydrated(true);
    fetch("/api/course-stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((rows) => rows && setCampusRows(rows))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (hydrated) saveEntries(entries);
  }, [entries, hydrated]);

  // Fetch any course we don't have yet.
  useEffect(() => {
    const need = [...new Set(entries.map((e) => e.slug))].filter((s) => !(s in courses));
    if (!need.length) return;
    setCourses((c) => ({ ...c, ...Object.fromEntries(need.map((s) => [s, undefined])) }));
    need.forEach((slug) =>
      fetch(`/api/courses/${encodeURIComponent(slug)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((c: CourseDetail) => setCourses((prev) => ({ ...prev, [slug]: c.sections?.length ? c : "missing" })))
        .catch(() => setCourses((prev) => ({ ...prev, [slug]: "missing" }))),
    );
  }, [entries, courses]);

  const campus = useMemo(() => (campusRows ? campusIndex(campusRows) : null), [campusRows]);
  const results = useMemo(() => {
    const m = new Map<string, ClassResult>();
    entries.forEach((e) => {
      const c = courses[e.slug];
      if (c && c !== "missing") m.set(e.id, analyzeClass(e, c, campus));
    });
    return m;
  }, [entries, courses, campus]);
  const list = useMemo(() => [...results.values()], [results]);
  const summary = useMemo(() => summarize(list, campus, entries), [list, campus, entries]);
  const loading = entries.some((e) => courses[e.slug] === undefined);

  const update = useCallback((id: string, patch: Partial<Entry>) => setEntries((es) => es.map((e) => (e.id === id ? { ...e, ...patch } : e))), []);
  const remove = useCallback((id: string) => setEntries((es) => es.filter((e) => e.id !== id)), []);
  const importLines = (lines: ParsedLine[], replace: boolean) => {
    const fresh = lines.map((l) => ({ id: newId(), slug: l.slug, term: l.term, grade: l.grade, units: l.units ?? 4 }));
    setEntries((es) => (replace ? fresh : [...es, ...fresh]));
    setTab("insights");
  };
  const addCourse = (code: string, term?: string) => {
    const e: Entry = { id: newId(), slug: courseSlug(code), grade: "A", units: 4, term };
    setEntries((es) => [...es, e]);
    setHighlight(e.id);
    setTab("classes");
    setTimeout(() => setHighlight(null), 2500);
  };

  const addButton = (
    <CoursePicker onPick={(c) => addCourse(c.code)} align="end">
      <Button size="sm">
        <Plus /> Add class
      </Button>
    </CoursePicker>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Your transcript, in context</h1>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Lock className="size-3.5" /> Your classes and grades are saved only in this browser.
          </p>
        </div>
        {entries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setPasteOpen(true)}>
              <ClipboardPaste /> Paste
            </Button>
            {addButton}
            <Button size="sm" variant="outline" onClick={() => setShareOpen(true)} disabled={!summary.letterCount}>
              <Share2 /> Share
            </Button>
          </div>
        )}
      </div>

      {!hydrated ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : entries.length === 0 ? (
        <EmptyState
          onPaste={() => setPasteOpen(true)}
          onSample={() => importLines(parseTranscript(SAMPLE_TRANSCRIPT), true)}
          addButton={addButton}
        />
      ) : (
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="insights">Insights</TabsTrigger>
            <TabsTrigger value="classes">
              Your classes <span className="ml-1 text-muted-foreground tabular">{entries.length}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="insights" className="mt-5 space-y-4">
            {loading && !list.length ? (
              <Skeleton className="h-64 rounded-2xl" />
            ) : summary.letterCount === 0 ? (
              <Panel>
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Add at least one letter-graded class to see insights.
                </p>
              </Panel>
            ) : (
              <Insights summary={summary} results={list} onShare={() => setShareOpen(true)} />
            )}
          </TabsContent>

          <TabsContent value="classes" className="mt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>Click any class to edit its grade, units, quarter or instructor.</span>
              <Button
                size="sm"
                variant="ghost"
                className="text-muted-foreground"
                onClick={() => {
                  if (confirm("Remove all classes from this browser?")) setEntries([]);
                }}
              >
                <Trash2 /> Clear all
              </Button>
            </div>
            <QuarterCards
              entries={entries}
              courses={courses}
              results={results}
              onChange={update}
              onRemove={remove}
              onAdd={addCourse}
              highlight={highlight}
            />
          </TabsContent>
        </Tabs>
      )}

      <PasteDialog open={pasteOpen} onOpenChange={setPasteOpen} onImport={importLines} hasEntries={entries.length > 0} />
      {summary.letterCount > 0 && <ShareDialog open={shareOpen} onOpenChange={setShareOpen} summary={summary} results={list} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function EmptyState({ onPaste, onSample, addButton }: { onPaste: () => void; onSample: () => void; addButton: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border bg-card px-6 py-14 text-center shadow-xs sm:px-12">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background:radial-gradient(50%_60%_at_50%_0%,color-mix(in_srgb,var(--brand)_14%,transparent),transparent)]"
      />
      <Sparkles className="relative mx-auto size-8 text-brand" />
      <h2 className="relative mt-4 text-2xl font-semibold tracking-tight">How did you really do?</h2>
      <p className="relative mx-auto mt-2 max-w-xl text-sm text-pretty text-muted-foreground">
        Add the classes you&apos;ve taken and your grades. We&apos;ll line them up against the real grade distributions: where you ranked
        in each class, how hard your schedule was compared to all of UCSD, your workload, and more.
      </p>
      <div className="relative mt-7 flex flex-wrap justify-center gap-2">
        <Button onClick={onPaste}>
          <ClipboardPaste /> Paste from transcript
        </Button>
        {addButton}
        <Button variant="ghost" onClick={onSample}>
          Try with sample data
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Insights({
  summary: s,
  results,
  onShare,
}: {
  summary: ReturnType<typeof summarize>;
  results: ClassResult[];
  onShare: () => void;
}) {
  const tier = s.harderThan != null ? difficultyTier(s.harderThan) : null;
  const letter = results.filter((r) => r.points != null && r.classGpa != null);

  const ranked = letter.filter((r) => r.percentile != null);
  const xLo = Math.min(2.5, ...ranked.map((r) => Math.floor(r.classGpa! * 4) / 4));

  return (
    <>
      {/* Headline numbers */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <BigStat
          label="Your GPA"
          value={fmt(s.overallGpa ?? s.gpa)}
          hint="Units-weighted over every letter-graded class you entered (A+ counts as 4.0). The comparison only uses classes with published SET data."
          footer={
            s.delta != null && (
              <>
                <span className={cn("font-semibold", s.delta >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-orange-600 dark:text-orange-400")}>
                  {s.delta >= 0 ? "+" : "−"}
                  {Math.abs(s.delta).toFixed(2)}
                </span>{" "}
                vs. the typical student ({fmt(s.typical)}) across the {s.letterCount} class{s.letterCount === 1 ? "" : "es"} with data
              </>
            )
          }
        />
        <BigStat
          label="Class standing"
          value={
            s.percentile != null ? (
              <>
                {ordinal(s.percentile)}
                <span className="text-base font-normal text-muted-foreground"> percentile</span>
              </>
            ) : (
              "—"
            )
          }
          hint="For each class: the share of classmates you out-graded (ties count half), averaged across your classes and weighted by units. 50th = exactly typical."
          footer={
            <>
              Above the class average in <b className="text-foreground">{s.beat}</b> of {s.letterCount} classes
            </>
          }
        />
        <BigStat
          label="Schedule difficulty"
          value={tier?.label ?? "—"}
          valueClass={tier?.tone}
          hint="Each course is ranked by its all-time average GPA against every UCSD course, weighted by enrollment. Lower GPA = harder."
          footer={
            s.harderThan != null ? (
              <div className="w-full">
                <Gauge value={s.harderThan} />
                <div className="mt-1.5">Harder than {pct(s.harderThan)} of UCSD classes</div>
              </div>
            ) : (
              "Loading campus data…"
            )
          }
        />
        <BigStat
          label="Workload"
          value={
            <>
              {fmt(s.avgHours, 1)}
              <span className="text-base font-normal text-muted-foreground"> hrs/wk per class</span>
            </>
          }
          hint="Average reported hours per week outside class for your classes. Heavier-than compares to all UCSD classes by student."
          footer={
            <>
              Heavier than {pct(s.heavierThan)} of UCSD classes
              {s.busiest && (
                <>
                  {" "}
                  · busiest {shortTerm(s.busiest.name)}: <b className="text-foreground">{Math.round(s.busiest.hours)} hrs/wk</b>
                </>
              )}
            </>
          }
        />
      </div>

      {/* Highlights */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {s.highlights.best && (
          <Highlight
            icon={<Award />}
            label="Best performance"
            r={s.highlights.best}
            stat={`${s.highlights.best.entry.grade} · ${ordinal(s.highlights.best.percentile ?? 0.5)} percentile`}
          />
        )}
        {s.highlights.toughestAced && (
          <Highlight
            icon={<Mountain />}
            label="Toughest class you aced"
            r={s.highlights.toughestAced}
            stat={`${s.highlights.toughestAced.entry.grade} where the average was ${fmt(s.highlights.toughestAced.classGpa)}`}
          />
        )}
        {s.highlights.hardest && (
          <Highlight
            icon={<Flame />}
            label="Hardest class you took"
            r={s.highlights.hardest}
            stat={`Class average ${fmt(s.highlights.hardest.classGpa)} · you got ${s.highlights.hardest.entry.grade}`}
          />
        )}
        {s.highlights.roughest && (
          <Highlight
            icon={<TrendingUp className="rotate-180" />}
            label="Toughest result"
            r={s.highlights.roughest}
            stat={`${s.highlights.roughest.entry.grade} · ${ordinal(s.highlights.roughest.percentile ?? 0.5)} percentile`}
          />
        )}
        {s.highlights.heaviest && (
          <Highlight
            icon={<Dumbbell />}
            label="Heaviest workload"
            r={s.highlights.heaviest}
            stat={`${fmt(s.highlights.heaviest.hours, 1)} hrs/week outside class`}
          />
        )}
        {s.highlights.easiest && (
          <Highlight
            icon={<Hourglass />}
            label="Easiest class"
            r={s.highlights.easiest}
            stat={`Class average ${fmt(s.highlights.easiest.classGpa)} · you got ${s.highlights.easiest.entry.grade}`}
          />
        )}
      </div>

      {/* You vs the class + grade mix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Panel
          className="lg:col-span-3"
          title="You vs. the class"
          description="Each class: how hard it is vs. where you finished among classmates"
          actions={
            <Button size="sm" variant="outline" onClick={onShare}>
              <Share2 /> Share
            </Button>
          }
        >
          <ScatterChart
            points={ranked.map((r) => ({
              id: r.entry.id,
              x: r.classGpa!,
              y: r.percentile! * 100,
              size: 1,
              r: 7,
              color: r.percentile! >= 0.5 ? "var(--series-3)" : "var(--series-2)",
              highlight: true,
              href: courseHref(r.course.code),
              tip: <ClassTip r={r} />,
            }))}
            xLabel="Class average GPA (harder ← → easier)"
            yLabel="Your percentile in the class"
            xDomain={[xLo, 4]}
            yDomain={[0, 100]}
            xFormat={(v) => v.toFixed(1)}
            yFormat={(v) => `${Math.round(v)}`}
            height={340}
            midline={{ y: 50, above: "better than most of the class", below: "below the class median" }}
          />
        </Panel>
        <Panel className="lg:col-span-2" title="Your grades vs. typical" description="Your grade mix vs what students in the same classes got">
          <ColumnChart
            categories={GRADES}
            categoryNames={GRADE_NAMES}
            series={[
              { name: "You", color: "var(--series-1)", values: s.mine },
              { name: "Typical student", color: "var(--grade-c)", values: s.typicalMix.map((v) => Math.round(v * 10) / 10) },
            ]}
            height={300}
            unit="grades"
          />
          <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px] bg-[var(--series-1)]" /> You
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px] bg-[var(--grade-c)]" /> Typical student in your classes
            </span>
          </div>
        </Panel>
      </div>

      {/* Terms */}
      {s.terms.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <Panel className="lg:col-span-3" title="Quarter by quarter" description="Your term GPA vs. what a typical student would get with the same schedule">
            <LineChart
              xs={s.terms.map((t) => shortTerm(t.name))}
              xNames={s.terms.map((t) => t.name)}
              series={[
                { name: "You", color: "var(--series-1)", values: s.terms.map((t) => t.gpa) },
                { name: "Typical", color: "var(--series-2)", values: s.terms.map((t) => t.typical), dashed: true },
              ]}
              yMin={Math.min(2, ...s.terms.flatMap((t) => [t.gpa ?? 4, t.typical ?? 4]).map((v) => Math.floor(v * 2) / 2))}
              yMax={4}
              height={240}
              extra={(i) => (
                <>
                  <TipDivider />
                  <TipRow label="Classes" value={s.terms[i].classes.map((c) => c.code).join(", ")} />
                  <TipRow label="Units" value={num(s.terms[i].units)} />
                  <TipRow label="Hours / week" value={Math.round(s.terms[i].hours)} />
                </>
              )}
            />
            <div className="mt-3 flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded bg-[var(--series-1)]" /> You
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 rounded bg-[var(--series-2)]" /> Typical for your schedule
              </span>
            </div>
          </Panel>
          <Panel className="lg:col-span-2" title="Weekly workload" description="Total reported hours/week outside class, summed over the term's classes">
            <ColumnChart
              categories={s.terms.map((t) => shortTerm(t.name))}
              categoryNames={s.terms.map((t) => `${t.name} · ${t.classes.length} classes`)}
              series={[{ name: "Hours / week", color: "var(--series-1)", values: s.terms.map((t) => Math.round(t.hours)) }]}
              mode="count"
              unit="hours per week"
              valueLabels
              height={240}
            />
          </Panel>
        </div>
      )}

      {/* Terms + departments tables */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {s.terms.length > 0 && (
          <Panel title="Terms" bodyClassName="pt-1">
            <SimpleTable
              head={["Term", "Classes", "GPA", "Typical", "Difficulty"]}
              rows={s.terms.map((t) => [
                t.name,
                `${t.classes.length} · ${num(t.units)}u`,
                <b key="g">{fmt(t.gpa)}</b>,
                fmt(t.typical),
                t.harderThan != null ? <DifficultyBadge key="d" harderThan={t.harderThan} /> : "—",
              ])}
            />
          </Panel>
        )}
        <Panel title="By department" bodyClassName="pt-1">
          <SimpleTable
            head={["Department", "Classes", "GPA", "Typical", "±"]}
            rows={s.depts.map((d) => [
              <span key="n" className="block max-w-56 truncate" title={d.unit.name}>
                {d.unit.name}
              </span>,
              `${d.classes.length} · ${num(d.units)}u`,
              <b key="g">{fmt(d.gpa)}</b>,
              fmt(d.typical),
              d.gpa != null && d.typical != null ? (
                <span
                  key="x"
                  className={d.gpa - d.typical >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-orange-600 dark:text-orange-400"}
                >
                  {d.gpa - d.typical >= 0 ? "+" : "−"}
                  {Math.abs(d.gpa - d.typical).toFixed(2)}
                </span>
              ) : (
                "—"
              ),
            ])}
          />
        </Panel>
      </div>

      {s.unmatched.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {s.unmatched.length} class{s.unmatched.length === 1 ? " has" : "es have"} no published SET data (usually research, independent study,
          seminars, or a quarter that hasn&apos;t been published yet): {s.unmatched.map((e) => e.slug.toUpperCase().replace("-", " ")).join(", ")}. They count toward your GPA but not
          the comparisons.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Standing uses UCSD&apos;s reported grade distribution for the offering you picked (or all sections). Letter buckets only: an A−
        counts with the A&apos;s. GPAs: A+/A 4.0, A− 3.7, B+ 3.3 … D 1.0, F 0. P/NP excluded.
      </p>
    </>
  );
}

function BigStat({
  label,
  value,
  footer,
  hint,
  valueClass,
}: {
  label: string;
  value: React.ReactNode;
  footer?: React.ReactNode;
  hint?: React.ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="flex flex-col rounded-2xl border bg-card p-5 shadow-xs">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {label}
        {hint && <InfoHint>{hint}</InfoHint>}
      </div>
      <div className={cn("mt-1.5 text-4xl font-semibold tracking-tight tabular", valueClass)}>{value}</div>
      <div className="mt-auto pt-2 text-xs leading-relaxed text-muted-foreground">{footer}</div>
    </div>
  );
}

function Gauge({ value }: { value: number }) {
  return (
    <div className="relative mt-1 h-2 rounded-full bg-[linear-gradient(90deg,var(--series-3),var(--grade-c),var(--series-5))]">
      <span
        className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground shadow"
        style={{ left: `${Math.min(97, Math.max(3, value * 100))}%` }}
      />
    </div>
  );
}

function Highlight({ icon, label, r, stat }: { icon: React.ReactNode; label: string; r: ClassResult; stat: string }) {
  return (
    <Link href={courseHref(r.course.code)} className="group flex gap-3.5 rounded-2xl border bg-card p-4 shadow-xs transition-colors hover:border-brand/40">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand [&_svg]:size-5">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="mt-0.5 truncate font-semibold group-hover:text-brand">
          {r.code} <span className="font-normal text-muted-foreground">{courseTitle(r.course.name)}</span>
        </div>
        <div className="mt-0.5 text-sm">{stat}</div>
        <GradeBar grades={r.agg.actualGrades} variant="thin" className="mt-2" title={r.code} subtitle={`You: ${r.entry.grade}`} />
      </div>
    </Link>
  );
}

function ClassTip({ r }: { r: ClassResult }) {
  return (
    <>
      <TipTitle sub={courseTitle(r.course.name)}>
        {r.code}
        {r.termName ? ` · ${r.termName}` : ""}
      </TipTitle>
      <GradeBar grades={r.agg.actualGrades} className="my-2" />
      <TipRow label="Your grade" value={`${r.entry.grade} (${fmt(r.points, 1)})`} strong />
      <TipRow label="Class average" value={fmt(r.classGpa)} />
      <TipRow label="Percentile in class" value={r.percentile != null ? ordinal(r.percentile) : "—"} />
      <TipRow label="Got your grade or better" value={pct(r.topShare)} />
      <TipRow label="Hours / week" value={fmt(r.hours, 1)} />
      {r.harderThan != null && <TipRow label="Harder than" value={`${pct(r.harderThan)} of UCSD`} />}
      <div className="mt-1 text-[11px] text-muted-foreground">Compared against: {r.scope}</div>
    </>
  );
}

function SimpleTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b">
            {head.map((h, i) => (
              <th key={h} className={cn("px-2 py-2 font-medium", i === 0 ? "pl-3 text-left" : "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} className="border-b border-border/70 last:border-0">
              {row.map((cell, ci) => (
                <td key={ci} className={cn("px-2 py-2.5 tabular", ci === 0 ? "pl-3 text-left" : "text-right")}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
