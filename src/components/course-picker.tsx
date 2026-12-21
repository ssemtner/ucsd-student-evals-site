"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Loader2 } from "lucide-react";
import type { CourseSummary, SearchResults } from "@/lib/types";
import { courseTitle, displayCode, fmt } from "@/lib/evals";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

/** Popover course search; `children` is the trigger. */
export function CoursePicker({
  children,
  onPick,
  align = "start",
}: {
  children: React.ReactNode;
  onPick: (course: CourseSummary) => void;
  align?: "start" | "end" | "center";
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (!open) return;
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(
      () => {
        fetch(`/api/search?q=${encodeURIComponent(query)}`)
          .then((r) => (r.ok ? r.json() : { courses: [] }))
          .then((d: SearchResults) => id === seq.current && setResults(d.courses ?? []))
          .catch(() => {})
          .finally(() => id === seq.current && setLoading(false));
      },
      query ? 140 : 0,
    );
    return () => clearTimeout(t);
  }, [query, open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align={align} className="w-[min(92vw,28rem)] p-0">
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
                    onPick(c);
                  }}
                  className="gap-2"
                >
                  <BookOpen className="text-muted-foreground" />
                  <div className="min-w-0 flex-1 truncate">
                    <span className="font-semibold">{displayCode(c.code)}</span>{" "}
                    <span className="text-muted-foreground">{courseTitle(c.name)}</span>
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
