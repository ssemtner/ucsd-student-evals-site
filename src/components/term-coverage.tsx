"use client";

import type { Stats } from "@/lib/types";
import { shortTerm } from "@/lib/evals";
import { ColumnChart } from "@/components/charts/column-chart";

export function TermCoverage({ terms }: { terms: Stats["terms"] }) {
  return (
    <ColumnChart
      categories={terms.map((t) => shortTerm(t.name))}
      categoryNames={terms.map((t) => t.name)}
      series={[{ name: "Sections", color: "var(--series-1)", values: terms.map((t) => t.sections) }]}
      mode="count"
      unit="sections"
      height={200}
      valueLabels
    />
  );
}
