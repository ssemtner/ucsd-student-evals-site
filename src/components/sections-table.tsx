"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronRight, ExternalLink, Search, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Section } from "@/lib/types";
import {
  ATTENDANCE,
  ATTENDANCE_COLORS,
  GRADES,
  GRADE_NAMES,
  HOURS,
  LEGACY_HOURS,
  LIKERT_INKS,
  aggregate,
  courseHref,
  displayCode,
  displayName,
  fmt,
  gpa,
  instructorHref,
  num,
  pct,
  sum,
} from "@/lib/evals";
import { Input } from "@/components/ui/input";
import { ColumnChart } from "@/components/charts/column-chart";
import { LikertChart } from "@/components/charts/likert-chart";
import { SegmentedBar } from "@/components/charts/segmented-bar";
import { GradeBar } from "./blocks";

type Context = "course" | "instructor";
type SortKey = "term" | "who" | "gpa" | "expected" | "hours" | "rating" | "responses";

/** Every section, sortable and filterable, each expandable into its full report. */
export function SectionsTable({
  sections,
  context,
  colorFor,
}: {
  sections: Section[];
  /** On a course page the "who" column is the instructor; on an instructor page it's the course. */
  context: Context;
  colorFor?: (s: Section) => string | undefined;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "term", desc: true });
  const [open, setOpen] = useState<number | null>(null);

  const rows = useMemo(
    () =>
      sections.map((s) => {
        const agg = aggregate([s]);
        return { s, agg, who: context === "course" ? displayName(s.instructor.name) : displayCode(s.course.code) };
      }),
    [sections, context],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? rows.filter(
          (r) =>
            r.who.toLowerCase().includes(q) ||
            r.s.instructor.name.toLowerCase().includes(q) ||
            r.s.course.name.toLowerCase().includes(q) ||
            r.s.term.name.toLowerCase().includes(q) ||
            r.s.section.toLowerCase().includes(q),
        )
      : rows;
    const v = (r: (typeof rows)[number]): number | string => {
      switch (sort.key) {
        case "term":
          return r.s.term.order * 1000 + (r.s.section.charCodeAt(0) || 0);
        case "who":
          return r.who;
        case "gpa":
          return r.agg.gpa ?? -1;
        case "expected":
          return r.agg.expectedGpa ?? -1;
        case "hours":
          return r.agg.avgHours ?? -1;
        case "rating":
          return r.agg.rating ?? -1;
        case "responses":
          return r.s.enrollment ? r.s.responses / r.s.enrollment : 0;
      }
    };
    return [...list].sort((a, b) => {
      const va = v(a);
      const vb = v(b);
      const c = typeof va === "string" ? va.localeCompare(vb as string) : (va as number) - (vb as number);
      return sort.desc ? -c : c;
    });
  }, [rows, query, sort]);

  const th = (key: SortKey, label: string, className?: string, right = true) => (
    <th className={cn("px-2 py-2 font-medium whitespace-nowrap", className)}>
      <button
        type="button"
        onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "who" }))}
        className={cn("inline-flex items-center gap-1 hover:text-foreground", right && "w-full justify-end", sort.key === key && "text-foreground")}
      >
        {label}
        {sort.key === key && (sort.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </button>
    </th>
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={context === "course" ? "Filter by instructor, term…" : "Filter by course, term…"}
            className="pl-8"
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {filtered.length} of {rows.length} sections · click a row for its full report
        </span>
      </div>
      <div className="-mx-2 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b">
              <th className="w-7" />
              {th("term", "Term", "text-left", false)}
              {th("who", context === "course" ? "Instructor" : "Course", "text-left", false)}
              <th className="hidden px-2 py-2 text-left font-medium sm:table-cell">Sec</th>
              <th className="w-[22%] min-w-28 px-2 py-2 text-left font-medium">Grades</th>
              {th("gpa", "GPA")}
              {th("expected", "Exp.", "hidden md:table-cell")}
              {th("hours", "Hrs/wk", "hidden md:table-cell")}
              {th("rating", "Rating", "hidden sm:table-cell")}
              {th("responses", "Responses", "hidden lg:table-cell")}
            </tr>
          </thead>
          <tbody>
            {filtered.map(({ s, agg, who }) => {
              const isOpen = open === s.sid;
              const shared = s.gradeGroupSections > 1;
              return (
                <Fragment key={s.sid}>
                  <tr
                    onClick={() => setOpen(isOpen ? null : s.sid)}
                    className={cn("cursor-pointer border-b border-border/70 hover:bg-accent/60", isOpen && "bg-accent/60")}
                  >
                    <td className="pl-2">
                      <ChevronRight className={cn("size-4 text-muted-foreground transition-transform", isOpen && "rotate-90")} />
                    </td>
                    <td className="px-2 py-2.5 whitespace-nowrap">{s.term.name}</td>
                    <td className="max-w-48 px-2 py-2.5">
                      <div className="flex items-center gap-2">
                        {colorFor?.(s) && <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: colorFor(s) }} />}
                        <Link
                          href={context === "course" ? instructorHref(s.instructor.id) : courseHref(s.course.code)}
                          onClick={(e) => e.stopPropagation()}
                          className="truncate font-medium hover:text-brand hover:underline"
                        >
                          {who}
                        </Link>
                      </div>
                    </td>
                    <td className="hidden px-2 py-2.5 text-muted-foreground tabular sm:table-cell">{s.section}</td>
                    <td className="px-2 py-2.5">
                      <GradeBar
                        grades={s.actualGrades}
                        title={`${who} · ${s.term.name}`}
                        subtitle={`Section ${s.section} · GPA ${fmt(agg.gpa)}`}
                        shared={shared}
                      />
                    </td>
                    <td className="px-2 py-2.5 text-right font-semibold tabular">
                      {fmt(agg.gpa)}
                      {shared && (
                        <span title="Combined grade report" className="ml-1 inline-flex align-[-2px] text-muted-foreground">
                          <Users className="size-3" />
                        </span>
                      )}
                    </td>
                    <td className="hidden px-2 py-2.5 text-right tabular md:table-cell">{fmt(agg.expectedGpa)}</td>
                    <td className="hidden px-2 py-2.5 text-right tabular md:table-cell">{fmt(agg.avgHours, 1)}</td>
                    <td className="hidden px-2 py-2.5 text-right tabular sm:table-cell">{fmt(agg.rating)}</td>
                    <td className="hidden px-2 py-2.5 text-right tabular lg:table-cell">
                      {num(s.responses)}/{num(s.enrollment)}{" "}
                      <span className="text-muted-foreground">({pct(s.enrollment ? s.responses / s.enrollment : null)})</span>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="border-b bg-muted/30">
                      <td colSpan={10} className="p-0">
                        <SectionDetail s={s} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SectionDetail({ s }: { s: Section }) {
  const legacy = s.hours.length === 4;
  const hoursTotal = sum(s.hours);
  const expTotal = sum(s.expectedGrades);
  const shared = s.gradeGroupSections > 1;
  return (
    <div className="grid gap-6 px-4 py-5 lg:grid-cols-2">
      <div className="space-y-5">
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Fact label="Course" value={<Link className="hover:underline" href={courseHref(s.course.code)}>{s.course.name}</Link>} />
          <Fact label="Instructor" value={<Link className="hover:underline" href={instructorHref(s.instructor.id)}>{s.instructor.name}</Link>} />
          <Fact label="Enrolled" value={num(s.enrollment)} />
          <Fact label="Responded" value={`${num(s.responses)} (${pct(s.enrollment ? s.responses / s.enrollment : null)})`} />
          <Fact label="GPA received" value={fmt(gpa(s.actualGrades))} />
          <Fact label="GPA expected" value={fmt(gpa(s.expectedGrades))} />
        </div>
        <div>
          <div className="mb-1 text-xs font-medium text-muted-foreground">Grades received vs expected</div>
          <ColumnChart
            categories={GRADES}
            categoryNames={GRADE_NAMES}
            height={180}
            series={[
              { name: "Received", color: "var(--series-1)", values: s.actualGrades },
              ...(expTotal ? [{ name: "Expected", color: "var(--series-2)", values: s.expectedGrades }] : []),
            ]}
          />
          {shared && (
            <p className="mt-2 text-xs text-muted-foreground">
              <Users className="mr-1 inline size-3 align-[-1px]" />
              UCSD reported one grade distribution covering {s.gradeGroupSections} sections
              {s.gradeGroupInstructors > 1 ? ` and ${s.gradeGroupInstructors} instructors` : ""} this term, so these grades
              aren&apos;t specific to this section.
            </p>
          )}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-xs font-medium text-muted-foreground">
              Hours/week outside class{legacy && " (2023 form, approx.)"}
            </div>
            <ColumnChart
              categories={legacy ? LEGACY_HOURS : HOURS}
              height={140}
              unit="respondents"
              series={[{ name: "Respondents", color: "var(--series-1)", values: s.hours }]}
            />
            {!hoursTotal && <p className="text-xs text-muted-foreground">No responses.</p>}
          </div>
          <div>
            <div className="mb-2 text-xs font-medium text-muted-foreground">Attended / engaged with material</div>
            <SegmentedBar
              values={s.attendance}
              colors={ATTENDANCE_COLORS}
              labels={ATTENDANCE}
              unit="respondents"
              title="How often did you attend / engage?"
              variant="tall"
              inlineLabels
              inks={LIKERT_INKS}
            />
          </div>
        </div>
        <a
          href={`https://academicaffairs.ucsd.edu/Modules/Evals/SET/Reports/SETSummary.aspx?sid=${s.sid}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline"
        >
          Official SET report (UCSD login) <ExternalLink className="size-3" />
        </a>
      </div>
      <div>
        <div className="mb-1 text-xs font-medium text-muted-foreground">Student ratings</div>
        <LikertChart ratings={s.ratings} />
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
