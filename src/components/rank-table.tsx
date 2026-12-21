"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ArrowUpRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Aggregate } from "@/lib/types";
import { fmt, num, shortTerm } from "@/lib/evals";
import { GradeBar } from "./blocks";

export type RankRow = {
  key: string;
  name: React.ReactNode;
  /** Plain-text name used for sorting and the grade tooltip. */
  label: string;
  sub?: React.ReactNode;
  color?: string;
  href?: string;
  agg: Aggregate;
  shared?: boolean;
};

type SortKey = "name" | "gpa" | "expectedGpa" | "avgHours" | "rating" | "sections" | "enrollment" | "last";

const COLS: { key: SortKey; label: string; className?: string; title?: string }[] = [
  { key: "gpa", label: "GPA", title: "Average GPA received (letter grades)" },
  { key: "expectedGpa", label: "Expected", className: "hidden md:table-cell", title: "GPA students expected when surveyed" },
  { key: "avgHours", label: "Hrs/wk", className: "hidden sm:table-cell", title: "Average hours per week outside class" },
  { key: "rating", label: "Rating", className: "hidden sm:table-cell", title: "Mean of all 11 questions, out of 5" },
  { key: "sections", label: "Sections", className: "hidden lg:table-cell" },
  { key: "enrollment", label: "Students", className: "hidden lg:table-cell" },
  { key: "last", label: "Last", className: "hidden xl:table-cell", title: "Most recent term" },
];

function value(r: RankRow, k: SortKey): number | string {
  switch (k) {
    case "name":
      return r.label;
    case "last":
      return r.agg.lastTerm?.order ?? 0;
    default:
      return r.agg[k] ?? -Infinity;
  }
}

/**
 * Sortable ranking table with an inline grade distribution per row.
 * Rows can be selectable (filter the page) and/or link to their own page.
 */
export function RankTable({
  rows,
  nameHeader,
  selected,
  onToggle,
  defaultSort = "gpa",
  initialLimit,
  emptyText = "Nothing to show.",
  linkRows,
}: {
  rows: RankRow[];
  nameHeader: string;
  selected?: Set<string>;
  onToggle?: (key: string) => void;
  defaultSort?: SortKey;
  initialLimit?: number;
  emptyText?: string;
  /** Clicking a row opens its page (instead of selecting it). */
  linkRows?: boolean;
}) {
  const router = useRouter();
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: defaultSort, desc: defaultSort !== "name" });
  const [expanded, setExpanded] = useState(false);

  const sorted = useMemo(() => {
    const s = [...rows].sort((a, b) => {
      const va = value(a, sort.key);
      const vb = value(b, sort.key);
      const c = typeof va === "string" ? va.localeCompare(vb as string) : (va as number) - (vb as number);
      return sort.desc ? -c : c;
    });
    return s;
  }, [rows, sort]);

  const visible = initialLimit && !expanded ? sorted.slice(0, initialLimit) : sorted;

  const header = (key: SortKey, label: string, className?: string, title?: string, align = "right") => (
    <th key={key} className={cn("px-2 py-2 font-medium whitespace-nowrap", className)} title={title}>
      <button
        type="button"
        onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "name" }))}
        className={cn(
          "inline-flex items-center gap-1 hover:text-foreground",
          align === "right" && "w-full justify-end",
          sort.key === key && "text-foreground",
        )}
      >
        {label}
        {sort.key === key && (sort.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </button>
    </th>
  );

  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;

  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="border-b">
            {header("name", nameHeader, "text-left pl-3", undefined, "left")}
            <th className="hidden w-[26%] min-w-28 px-2 py-2 text-left font-medium sm:table-cell">Grades received</th>
            {COLS.map((c) => header(c.key, c.label, c.className, c.title))}
            {rows.some((r) => r.href) && <th className="w-8" />}
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => {
            const isSel = selected?.has(r.key);
            return (
              <tr
                key={r.key}
                onClick={onToggle ? () => onToggle(r.key) : linkRows && r.href ? () => router.push(r.href!) : undefined}
                className={cn(
                  "border-b border-border/70 last:border-0 transition-colors",
                  (onToggle || linkRows) && "cursor-pointer hover:bg-accent/60",
                  isSel && "bg-brand-soft hover:bg-brand-soft",
                )}
              >
                <td className="max-w-[60vw] py-2.5 pr-2 pl-3 sm:max-w-none">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {onToggle && (
                      <span
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors",
                          isSel ? "border-transparent text-white" : "border-input",
                        )}
                        style={isSel ? { background: r.color ?? "var(--brand)" } : undefined}
                      >
                        {isSel && <Check className="size-3" strokeWidth={3} />}
                      </span>
                    )}
                    {!onToggle && r.color && <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: r.color }} />}
                    <div className="min-w-0">
                      <div className="truncate font-medium">{r.name}</div>
                      {r.sub && <div className="truncate text-xs text-muted-foreground">{r.sub}</div>}
                      <GradeBar grades={r.agg.actualGrades} variant="thin" className="mt-1.5 w-40 sm:hidden" title={r.label} />
                    </div>
                  </div>
                </td>
                <td className="hidden px-2 py-2.5 sm:table-cell">
                  <GradeBar
                    grades={r.agg.actualGrades}
                    title={r.label}
                    subtitle={`GPA ${fmt(r.agg.gpa)} · ${num(r.agg.sections)} section${r.agg.sections === 1 ? "" : "s"}`}
                    shared={r.shared}
                  />
                </td>
                <td className="px-2 py-2.5 text-right font-semibold tabular">{fmt(r.agg.gpa)}</td>
                <td className="hidden px-2 py-2.5 text-right tabular md:table-cell">{fmt(r.agg.expectedGpa)}</td>
                <td className="hidden px-2 py-2.5 text-right tabular sm:table-cell">{fmt(r.agg.avgHours, 1)}</td>
                <td className="hidden px-2 py-2.5 text-right tabular sm:table-cell">{fmt(r.agg.rating)}</td>
                <td className="hidden px-2 py-2.5 text-right tabular lg:table-cell">{num(r.agg.sections)}</td>
                <td className="hidden px-2 py-2.5 text-right tabular lg:table-cell">{num(r.agg.enrollment)}</td>
                <td className="hidden px-2 py-2.5 text-right text-muted-foreground tabular xl:table-cell">
                  {r.agg.lastTerm ? shortTerm(r.agg.lastTerm.name) : "—"}
                </td>
                {rows.some((x) => x.href) && (
                  <td className="py-2.5 pr-3 pl-1 text-right">
                    {r.href && (
                      <Link
                        href={r.href}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                        aria-label={`Open ${r.label}`}
                      >
                        <ArrowUpRight className="size-4" />
                      </Link>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {initialLimit && rows.length > initialLimit && (
        <div className="pt-3 text-center">
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="text-sm font-medium text-brand hover:underline"
          >
            {expanded ? "Show fewer" : `Show all ${rows.length}`}
          </button>
        </div>
      )}
    </div>
  );
}
