import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import type { UnitSummary } from "@/lib/types";
import { compact, courseHref, fmt, num, shortTerm, unitHref } from "@/lib/evals";
import { SearchCommand } from "@/components/search-command";
import { GradeBar, Panel } from "@/components/blocks";
import { GradeHero } from "@/components/panels";
import { TermCoverage } from "@/components/term-coverage";

// Rendered per request (data is cached for 10 min) so builds don't depend on the API.
export const dynamic = "force-dynamic";

const POPULAR = ["CSE|12", "MATH|20C", "CHEM|6A", "BILD|1", "ECON|1", "PSYC|1", "COGS|108", "MATH|18", "CSE|101", "PHYS|2A"];

export default async function Home() {
  const [stats, units] = await Promise.all([api.stats(), api.units()]);
  const s = stats.summary;
  const big = units.filter((u) => u.summary.sections >= 60 && u.summary.gpa != null);
  const by = (f: (u: UnitSummary) => number, desc = true) =>
    [...big].sort((a, b) => (desc ? f(b) - f(a) : f(a) - f(b))).slice(0, 6);

  return (
    <div className="space-y-12">
      <section className="relative pt-6 text-center sm:pt-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-20 -z-10 h-80 [background:radial-gradient(50%_60%_at_50%_0%,color-mix(in_srgb,var(--brand)_16%,transparent),transparent)]"
        />
        <p className="text-sm font-medium text-brand">UC San Diego · Student Evaluations of Teaching</p>
        <h1 className="mx-auto mt-3 max-w-3xl text-4xl font-semibold tracking-tighter text-balance sm:text-6xl">
          Know the class before you enroll.
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
          Real grade distributions, weekly workload and student ratings for {num(stats.courses)} courses and{" "}
          {num(stats.instructors)} instructors, from {compact(s.responses)} evaluations since{" "}
          {stats.terms[0]?.name.replace(/.* (\d{4})$/, "$1")}.
        </p>
        <div className="mx-auto mt-8 max-w-2xl">
          <SearchCommand variant="hero" />
        </div>
        <div className="mx-auto mt-4 flex max-w-2xl flex-wrap justify-center gap-2">
          {POPULAR.map((c) => (
            <Link
              key={c}
              href={courseHref(c)}
              className="rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-brand/40 hover:text-foreground"
            >
              {c.replace("|", " ")}
            </Link>
          ))}
        </div>
      </section>

      <Link
        href="/transcript"
        className="group flex flex-col items-start gap-4 rounded-3xl border bg-card p-6 shadow-xs transition-colors hover:border-brand/40 sm:flex-row sm:items-center"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <Sparkles className="size-6" />
        </span>
        <div className="flex-1">
          <div className="text-lg font-semibold tracking-tight">How did you really do?</div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Add your classes and grades to see where you ranked in each class, how hard your schedule was compared to all of UCSD,
            and a shareable report card. Saved only in your browser.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-sm font-medium text-brand group-hover:underline">
          Try it <ArrowRight className="size-4" />
        </span>
      </Link>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          ["Sections evaluated", num(s.sections)],
          ["Survey responses", num(s.responses)],
          ["Courses", num(stats.courses)],
          ["Instructors", num(stats.instructors)],
          ["Terms", `${stats.terms.length} · ${shortTerm(stats.terms[0].name)}–${shortTerm(stats.terms.at(-1)!.name)}`],
        ].map(([l, v]) => (
          <div key={l} className="rounded-2xl border bg-card px-4 py-3.5 shadow-xs">
            <div className="text-xs text-muted-foreground">{l}</div>
            <div className="mt-1 text-xl font-semibold tracking-tight tabular">{v}</div>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <h2 className="text-xl font-semibold tracking-tight">UCSD-wide</h2>
          <span className="text-xs text-muted-foreground">
            {fmt(s.avgHours, 1)} hrs/week average · rated {fmt(s.rating)} / 5
          </span>
        </div>
        <GradeHero agg={s} title="Every evaluated UCSD section" />
        <Panel title="Coverage by term" description="Sections with published evaluations">
          <TermCoverage terms={stats.terms} />
        </Panel>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Departments</h2>
            <p className="text-sm text-muted-foreground">Departments with at least 60 evaluated sections</p>
          </div>
          <Link href="/departments" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
            All {units.length} departments <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Leaderboard title="Highest average GPA" units={by((u) => u.summary.gpa ?? 0)} metric={(u) => fmt(u.summary.gpa)} />
          <Leaderboard title="Lowest average GPA" units={by((u) => u.summary.gpa ?? 0, false)} metric={(u) => fmt(u.summary.gpa)} />
          <Leaderboard
            title="Most hours per week"
            units={by((u) => u.summary.avgHours ?? 0)}
            metric={(u) => `${fmt(u.summary.avgHours, 1)}h`}
          />
        </div>
      </section>
    </div>
  );
}

function Leaderboard({ title, units, metric }: { title: string; units: UnitSummary[]; metric: (u: UnitSummary) => string }) {
  return (
    <Panel title={title} bodyClassName="pt-1">
      <ol className="divide-y">
        {units.map((u, i) => (
          <li key={u.id}>
            <Link href={unitHref(u.id)} className="flex items-center gap-3 py-2.5 hover:text-brand">
              <span className="w-4 text-xs text-muted-foreground tabular">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{u.name}</span>
              <GradeBar grades={u.summary.actualGrades} className="hidden w-20 sm:flex" title={u.name} subtitle={`GPA ${fmt(u.summary.gpa)}`} />
              <span className="w-12 text-right text-sm font-semibold tabular">{metric(u)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
