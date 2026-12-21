import type { Metadata } from "next";
import Form from "next/form";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import { displayName, instructorHref } from "@/lib/evals";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/blocks";
import { RankTable } from "@/components/rank-table";

export const metadata: Metadata = { title: "Instructors" };

export default async function InstructorsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 80);
  const list = await api.instructors(q, 1, 100);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Instructors</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {q ? `Matching “${q}”` : "Most-evaluated instructors"} · click a row to open their profile
        </p>
      </div>
      <Form action="/instructors" className="relative max-w-sm">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input name="q" defaultValue={q} placeholder="Search by name…" className="pl-8" />
      </Form>
      <Panel bodyClassName="pt-2">
        <RankTable
          rows={list.map((i) => ({
            key: String(i.id),
            label: displayName(i.name),
            name: displayName(i.name),
            sub: `${i.name} · ${i.courses} course${i.courses === 1 ? "" : "s"}`,
            href: instructorHref(i.id),
            agg: i.summary,
          }))}
          nameHeader="Instructor"
          defaultSort="sections"
          linkRows
          emptyText="No instructors match that search."
        />
      </Panel>
    </div>
  );
}
