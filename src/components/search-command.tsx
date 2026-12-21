"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Building2, Loader2, Search, UserRound } from "lucide-react";
import type { SearchResults } from "@/lib/types";
import { courseHref, courseTitle, displayCode, displayName, fmt, instructorHref, unitHref } from "@/lib/evals";
import { cn } from "@/lib/utils";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { GradeBar, Kbd } from "./blocks";

const EMPTY: SearchResults = { courses: [], instructors: [], units: [] };

export function SearchCommand({ variant = "header" }: { variant?: "header" | "hero" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>(EMPTY);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  // Only the header instance owns the global shortcut so it isn't bound twice.
  useEffect(() => {
    if (variant !== "header") return;
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !isTyping(e))) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const openEvt = () => setOpen(true);
    document.addEventListener("keydown", down);
    window.addEventListener("open-search", openEvt);
    return () => {
      document.removeEventListener("keydown", down);
      window.removeEventListener("open-search", openEvt);
    };
  }, [variant]);

  useEffect(() => {
    if (!open && variant === "header") return;
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(
      () => {
        fetch(`/api/search?q=${encodeURIComponent(query)}`)
          .then((r) => (r.ok ? r.json() : EMPTY))
          .then((data: SearchResults) => {
            if (id === seq.current) setResults(data);
          })
          .catch(() => {})
          .finally(() => id === seq.current && setLoading(false));
      },
      query ? 140 : 0,
    );
    return () => clearTimeout(t);
  }, [query, open, variant]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  if (variant === "hero") {
    return (
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event("open-search"))}
        className="group flex h-14 w-full items-center gap-3 rounded-2xl border bg-card px-5 text-left text-base text-muted-foreground shadow-lg shadow-black/5 transition-colors hover:border-brand/40"
      >
        <Search className="size-5 text-brand" />
        <span className="flex-1 truncate">Search a course, professor, or department…</span>
        <Kbd>⌘K</Kbd>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 w-full items-center gap-2 rounded-lg border bg-muted/50 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted sm:w-72"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Search…</span>
        <Kbd>⌘K</Kbd>
      </button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search"
        description="Search courses, instructors and departments"
        className="top-[18%] translate-y-0 sm:max-w-2xl"
        shouldFilter={false}
      >
        <CommandInput placeholder="Try “CSE 12”, “organic chemistry”, or a professor’s name" value={query} onValueChange={setQuery} />
        <CommandList className="max-h-[min(60vh,520px)]">
          <CommandEmpty>
            {loading ? (
              <Loader2 className="mx-auto size-4 animate-spin text-muted-foreground" />
            ) : (
              "No matches. Try a course code like “MATH 20C”."
            )}
          </CommandEmpty>
          {results.courses.length > 0 && (
            <CommandGroup heading={query ? "Courses" : "Most-evaluated courses"}>
              {results.courses.map((c) => (
                <CommandItem key={c.code} value={`c-${c.code}`} onSelect={() => go(courseHref(c.code))} className="gap-3 py-2">
                  <BookOpen className="text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">
                      <span className="font-semibold">{displayCode(c.code)}</span>{" "}
                      <span className="text-muted-foreground">{courseTitle(c.name)}</span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {c.unit.name} · {c.summary.sections} sections · {c.instructors} instructor{c.instructors === 1 ? "" : "s"}
                    </div>
                  </div>
                  <div className="hidden w-24 sm:block">
                    <GradeBar grades={c.summary.actualGrades} variant="thin" title={displayCode(c.code)} />
                  </div>
                  <span className="w-10 text-right text-sm font-semibold tabular">{fmt(c.summary.gpa)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {results.instructors.length > 0 && (
            <CommandGroup heading="Instructors">
              {results.instructors.map((i) => (
                <CommandItem key={i.id} value={`i-${i.id}`} onSelect={() => go(instructorHref(i.id))} className="gap-3 py-2">
                  <UserRound className="text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{displayName(i.name)}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {i.name} · {i.courses} course{i.courses === 1 ? "" : "s"} · {i.summary.sections} sections
                    </div>
                  </div>
                  <div className="hidden w-24 sm:block">
                    <GradeBar grades={i.summary.actualGrades} variant="thin" title={displayName(i.name)} />
                  </div>
                  <span className="w-10 text-right text-sm font-semibold tabular">{fmt(i.summary.gpa)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {results.units.length > 0 && (
            <CommandGroup heading="Departments">
              {results.units.map((u) => (
                <CommandItem key={u.id} value={`u-${u.id}`} onSelect={() => go(unitHref(u.id))} className="gap-3">
                  <Building2 className="text-muted-foreground" />
                  <span className="flex-1 truncate">{u.name}</span>
                  <span className="text-xs text-muted-foreground">{u.courses} courses</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
        <div className={cn("flex items-center gap-3 border-t px-3 py-2 text-[11px] text-muted-foreground")}>
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> navigate
          </span>
          <span className="flex items-center gap-1">
            <Kbd>↵</Kbd> open
          </span>
          <span className="ml-auto">GPA = average received</span>
        </div>
      </CommandDialog>
    </>
  );
}

function isTyping(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}
