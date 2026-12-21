// "Your transcript, in context": all computation for the personal grades feature.
// Entries live only in the browser (localStorage); course data comes from the API.

import type { Aggregate, CourseDetail, Section } from "./types";
import { aggregate, courseSlug, displayCode, gpa as gpaOf, groupBy, shortTerm, sum } from "./evals";

// ---------------------------------------------------------------------------
// Grades

export const GRADE_OPTIONS = ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D", "F", "P", "NP"] as const;
export type Grade = (typeof GRADE_OPTIONS)[number];

const POINTS: Partial<Record<Grade, number>> = {
  "A+": 4, A: 4, "A-": 3.7, "B+": 3.3, B: 3, "B-": 2.7, "C+": 2.3, C: 2, "C-": 1.7, D: 1, F: 0,
};
export const gradePoints = (g: Grade) => POINTS[g] ?? null;
export const isLetter = (g: Grade) => POINTS[g] != null;
/** Index into the SET buckets [A, B, C, D, F, P, NP]. */
export function gradeBucket(g: Grade) {
  if (g === "P") return 5;
  if (g === "NP") return 6;
  return { A: 0, B: 1, C: 2, D: 3, F: 4 }[g[0] as "A" | "B" | "C" | "D" | "F"];
}

// ---------------------------------------------------------------------------
// Entries

export type Entry = {
  id: string;
  slug: string;
  /** Short term key like "FA24" / "S125" (matches `shortTerm`). */
  term?: string;
  instructorId?: number;
  grade: Grade;
  units: number;
};

export const STORAGE_KEY = "triton-evals:transcript:v1";

export function loadEntries(): Entry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((e) => e && typeof e.slug === "string" && GRADE_OPTIONS.includes(e.grade)) : [];
  } catch {
    return [];
  }
}
export function saveEntries(entries: Entry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    /* storage unavailable (private mode): the session still works */
  }
}
export const newId = () => Math.random().toString(36).slice(2, 10);

// ---------------------------------------------------------------------------
// Transcript paste parsing

const GRADE_RE = "A\\+|A-|A|B\\+|B-|B|C\\+|C-|C|D|F|P|NP";

/** Normalize assorted term spellings to a short key ("FA24", "S124"). */
export function termKeyFrom(text: string): string | null {
  const t = text.trim();
  let m = t.match(/\b(Fall|Winter|Spring)\s+(?:Quarter\s+)?(?:20)?(\d{2})\b/i);
  if (m) return `${{ fall: "FA", winter: "WI", spring: "SP" }[m[1].toLowerCase() as "fall"]}${m[2]}`;
  m = t.match(/\bSummer\s+Session\s+(II|I|1|2)\s+(?:20)?(\d{2})\b/i);
  if (m) return `${m[1].toUpperCase() === "I" || m[1] === "1" ? "S1" : "S2"}${m[2]}`;
  m = t.match(/\b(FA|WI|SP|S1|S2|SU1|SU2)\s?'?(\d{2})\b/i);
  if (m) {
    const s = m[1].toUpperCase();
    return `${s === "SU1" ? "S1" : s === "SU2" ? "S2" : s}${m[2]}`;
  }
  return null;
}

/** "FA24" -> { name: "Fall 2024", order } (order matches the API's term ordering). */
export function termFromKey(key: string): { name: string; order: number } {
  const m = key.match(/^(FA|WI|SP|S1|S2|SPC)(\d{2})$/);
  if (!m) return { name: key, order: 0 };
  const year = 2000 + Number(m[2]);
  const [name, season] = {
    WI: ["Winter", 0],
    SP: ["Spring", 1],
    S1: ["Summer Session I", 2],
    S2: ["Summer Session II", 3],
    SPC: ["Special Session", 4],
    FA: ["Fall", 5],
  }[m[1]] as [string, number];
  return { name: `${name} ${year}`, order: year * 10 + season };
}

export type ParsedLine = { code: string; slug: string; grade: Grade; units?: number; term?: string; raw: string };

/**
 * Parse pasted transcript / academic history text. Handles lines like
 *   "CSE 12  Basic Data Struct & OO Design  4.00  A-"
 *   "MATH 20C B+"
 * and term headers ("Fall Quarter 2023", "FA23") that apply to the lines after them.
 */
function parseSimple(text: string): ParsedLine[] {
  const out: ParsedLine[] = [];
  let term: string | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) continue;
    const course = line.match(/^\s*([A-Z]{2,5})\s?(\d{1,3}[A-Z]{0,2})\b/i);
    if (!course) {
      const t = termKeyFrom(line);
      if (t) term = t;
      continue;
    }
    const rest = line.slice(course[0].length);
    // Prefer "<units> <grade>" (academic history); otherwise the last grade-like token.
    let grade: string | undefined;
    let units: number | undefined;
    const withUnits = [...rest.matchAll(new RegExp(`(\\d{1,2}(?:\\.\\d{1,2})?)\\s+(${GRADE_RE})(?=\\s|$)`, "g"))].at(-1);
    if (withUnits) {
      units = Number(withUnits[1]);
      grade = withUnits[2];
    } else {
      const tokens = [...rest.matchAll(new RegExp(`(?:^|\\s)(${GRADE_RE})(?=\\s|$)`, "g"))];
      grade = tokens.at(-1)?.[1];
      // Hand-typed "cse 101 a-": accept lowercase only when the grade is all that follows the code.
      if (!grade && new RegExp(`^\\s*(${GRADE_RE})\\s*$`, "i").test(rest)) grade = rest.trim().toUpperCase();
    }
    if (!grade) {
      // Headers like "FA23" look like a course code; treat them as a term instead.
      const t = termKeyFrom(line);
      if (t) term = t;
      continue;
    }
    const inlineTerm = termKeyFrom(rest) ?? undefined;
    const code = `${course[1].toUpperCase()}|${course[2].toUpperCase()}`;
    out.push({
      code,
      slug: courseSlug(code),
      grade: grade.toUpperCase() as Grade,
      units: units && units > 0 && units <= 12 ? units : undefined,
      term: inlineTerm ?? term,
      raw,
    });
  }
  return out;
}


// ---- TritonLink "Academic History" (copied from the web page)
//
//   2025/2026 Spring Quarter          <- academic year; Fall = first year, Winter/Spring/Summer = second
//   \tCSE-123\tComputer Networks\t    <- zero-padded code with a hyphen ("CHEM-006A")
//   4.00                              <- units on their own line
//   \tCNV - Letter Grade\tA+\t16.0000  <- grading option, grade (blank while in progress), points

const TSS_COURSE = /^([A-Z]{2,5})-(\d{1,3}[A-Z]{0,2})(?:\s|$)/;
const TSS_TERM = /^(\d{4})\s*\/\s*(\d{4})\s+(Fall|Winter|Spring|Summer)(?:\s+Session\s+(II|I|1|2))?/i;
const GRADE_SET = new Set<string>(GRADE_OPTIONS);

function tssTermKey(m: RegExpMatchArray) {
  const [, y1, y2, season, session] = m;
  const yy = (season.toLowerCase() === "fall" ? y1 : y2).slice(2);
  const s = season.toLowerCase();
  if (s === "fall") return `FA${yy}`;
  if (s === "winter") return `WI${yy}`;
  if (s === "spring") return `SP${yy}`;
  return `${session && (session.toUpperCase() === "II" || session === "2") ? "S2" : "S1"}${yy}`;
}

function parseTritonLink(text: string): ParseResult {
  const lines = text.split(/\r?\n/);
  const out: ParsedLine[] = [];
  const pending: string[] = [];
  let term: string | undefined;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const t = line.match(TSS_TERM);
    if (t) {
      term = tssTermKey(t);
      continue;
    }
    const c = line.match(TSS_COURSE);
    if (!c) continue;
    const code = `${c[1]}|${c[2].replace(/^0+(?=\d)/, "")}`;
    let units: number | undefined;
    let grade: string | undefined;
    // The record's remaining fields follow on the next few lines, up to the next course or term.
    for (let j = i + 1; j < Math.min(lines.length, i + 8); j++) {
      const l = lines[j].trim();
      if (!l) continue;
      if (TSS_COURSE.test(l) || TSS_TERM.test(l)) break;
      if (units == null && /^\d{1,2}(\.\d+)?$/.test(l)) {
        units = Number(l);
        continue;
      }
      const cells = lines[j].split("\t").map((x) => x.trim()).filter(Boolean);
      grade = cells.find((x) => GRADE_SET.has(x.toUpperCase()))?.toUpperCase();
      if (grade || /grade|pass/i.test(l)) break;
    }
    if (!grade) {
      pending.push(displayCode(code));
      continue;
    }
    out.push({
      code,
      slug: courseSlug(code),
      grade: grade as Grade,
      units: units && units > 0 && units <= 12 ? units : undefined,
      term,
      raw: lines[i],
    });
  }
  return { lines: out, pending };
}

export type ParseResult = { lines: ParsedLine[]; /** Classes listed without a grade yet. */ pending: string[] };

/** Auto-detects TritonLink's academic history; falls back to one-class-per-line text. */
export function parseTranscriptDetailed(text: string): ParseResult {
  const isTritonLink = text.split(/\r?\n/).some((l) => TSS_COURSE.test(l.trim()));
  return isTritonLink ? parseTritonLink(text) : { lines: parseSimple(text), pending: [] };
}

export const parseTranscript = (text: string) => parseTranscriptDetailed(text).lines;

// ---------------------------------------------------------------------------
// Campus index (for ranking difficulty / workload)

export type CampusRow = readonly [code: string, enrollment: number, gpa: number | null, hours: number | null];

/** Enrollment-weighted CDF helpers over every UCSD course. */
export function campusIndex(rows: CampusRow[]) {
  const byGpa = rows.filter((r) => r[2] != null && r[1] > 0).map((r) => [r[2]!, r[1]] as const).sort((a, b) => a[0] - b[0]);
  const byHours = rows.filter((r) => r[3] != null && r[1] > 0).map((r) => [r[3]!, r[1]] as const).sort((a, b) => a[0] - b[0]);
  const totalG = sum(byGpa.map((r) => r[1]));
  const totalH = sum(byHours.map((r) => r[1]));
  const shareBelow = (list: (readonly [number, number])[], total: number, v: number) => {
    let below = 0;
    let same = 0;
    for (const [x, w] of list) {
      if (x < v - 1e-9) below += w;
      else if (Math.abs(x - v) <= 1e-9) same += w;
      else break;
    }
    return total ? (below + same / 2) / total : 0.5;
  };
  return {
    /** Share of UCSD students (by enrollment) in classes with a HIGHER average GPA, i.e. easier. */
    harderThan: (classGpa: number) => 1 - shareBelow(byGpa, totalG, classGpa),
    /** Share of UCSD students in classes with FEWER weekly hours. */
    heavierThan: (hours: number) => shareBelow(byHours, totalH, hours),
    campusGpa: totalG ? sum(byGpa.map(([g, w]) => g * w)) / totalG : null,
    campusHours: totalH ? sum(byHours.map(([h, w]) => h * w)) / totalH : null,
  };
}
export type CampusIndex = ReturnType<typeof campusIndex>;

/** 0.7 -> "70th" */
export function ordinal(p: number) {
  const n = Math.max(1, Math.min(99, Math.round(p * 100)));
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}

export function difficultyTier(harderThan: number) {
  if (harderThan >= 0.8) return { label: "Very hard", tone: "text-red-600 dark:text-red-400", bg: "bg-red-500/10" };
  if (harderThan >= 0.6) return { label: "Hard", tone: "text-orange-600 dark:text-orange-400", bg: "bg-orange-500/10" };
  if (harderThan >= 0.4) return { label: "Average", tone: "text-muted-foreground", bg: "bg-muted" };
  if (harderThan >= 0.2) return { label: "Easy", tone: "text-sky-700 dark:text-sky-300", bg: "bg-sky-500/10" };
  return { label: "Very easy", tone: "text-emerald-700 dark:text-emerald-300", bg: "bg-emerald-500/10" };
}

// ---------------------------------------------------------------------------
// Per-class analysis

export type ClassResult = {
  entry: Entry;
  course: CourseDetail;
  code: string;
  /** Sections used for the comparison and how specific they are. */
  sections: Section[];
  scope: "instructor + term" | "term" | "instructor" | "all sections";
  termName?: string;
  termOrder: number;
  instructorName?: string;
  agg: Aggregate;
  classGpa: number | null;
  points: number | null;
  /** Your grade minus the class average GPA. */
  delta: number | null;
  /** Share of the class that got your grade bucket or better (lower = better). */
  topShare: number | null;
  /** Midpoint percentile rank: share you beat + half of ties (higher = better). */
  percentile: number | null;
  harderThan: number | null;
  heavierThan: number | null;
  hours: number | null;
};

export function analyzeClass(entry: Entry, course: CourseDetail, campus: CampusIndex | null): ClassResult {
  const all = course.sections;
  const inTerm = entry.term ? all.filter((s) => shortTerm(s.term.name) === entry.term) : [];
  const withIns = (list: Section[]) => (entry.instructorId ? list.filter((s) => s.instructor.id === entry.instructorId) : []);
  let sections: Section[];
  let scope: ClassResult["scope"];
  if (withIns(inTerm).length) [sections, scope] = [withIns(inTerm), "instructor + term"];
  else if (inTerm.length) [sections, scope] = [inTerm, "term"];
  else if (withIns(all).length) [sections, scope] = [withIns(all), "instructor"];
  else [sections, scope] = [all, "all sections"];

  const agg = aggregate(sections);
  const classGpa = agg.gpa;
  const points = gradePoints(entry.grade);
  const g = agg.actualGrades;
  const letterTotal = g[0] + g[1] + g[2] + g[3] + g[4];
  let topShare: number | null = null;
  let percentile: number | null = null;
  if (isLetter(entry.grade) && letterTotal > 0) {
    const b = gradeBucket(entry.grade);
    const better = sum(g.slice(0, b));
    const same = g[b];
    topShare = (better + same) / letterTotal;
    percentile = (letterTotal - better - same + same / 2) / letterTotal;
  }
  const term = entry.term ? inTerm[0]?.term : undefined;
  const ins = entry.instructorId ? all.find((s) => s.instructor.id === entry.instructorId)?.instructor : undefined;
  // Rank against campus using the whole course, so difficulty means "this class", not one offering.
  const courseGpa = gpaOf(aggregate(all).actualGrades);
  const courseHours = aggregate(all).avgHours;
  return {
    entry,
    course,
    code: displayCode(course.code),
    sections,
    scope,
    termName: term?.name,
    termOrder: term?.order ?? 0,
    instructorName: ins?.name,
    agg,
    classGpa,
    points,
    delta: points != null && classGpa != null ? points - classGpa : null,
    topShare,
    percentile,
    harderThan: campus && courseGpa != null ? campus.harderThan(courseGpa) : null,
    heavierThan: campus && courseHours != null ? campus.heavierThan(courseHours) : null,
    hours: agg.avgHours,
  };
}

// ---------------------------------------------------------------------------
// Whole-transcript summary

const wmean = (pairs: [number | null, number][]) => {
  const v = pairs.filter((p): p is [number, number] => p[0] != null && p[1] > 0);
  const w = sum(v.map((p) => p[1]));
  return w ? sum(v.map(([x, u]) => x * u)) / w : null;
};

export type TermSummary = {
  key: string;
  name: string;
  order: number;
  classes: ClassResult[];
  units: number;
  gpa: number | null;
  typical: number | null;
  hours: number;
  harderThan: number | null;
};

export function summarize(results: ClassResult[], campus: CampusIndex | null, entries: Entry[] = []) {
  const letter = results.filter((r) => r.points != null && r.classGpa != null);
  const allLetter = entries.filter((e) => isLetter(e.grade));
  const overallGpa = wmean(allLetter.map((e) => [gradePoints(e.grade), e.units]));
  const matched = new Set(results.map((r) => r.entry.id));
  const unmatched = entries.filter((e) => !matched.has(e.id));
  const gpa = wmean(letter.map((r) => [r.points, r.entry.units]));
  const typical = wmean(letter.map((r) => [r.classGpa, r.entry.units]));
  const percentile = wmean(letter.map((r) => [r.percentile, r.entry.units]));
  const topShare = wmean(letter.map((r) => [r.topShare, r.entry.units]));
  const harderThan = wmean(results.map((r) => [r.harderThan, r.entry.units]));
  const heavierThan = wmean(results.map((r) => [r.heavierThan, r.entry.units]));
  const avgHours = wmean(results.map((r) => [r.hours, 1]));
  const beat = letter.filter((r) => (r.delta ?? 0) > 0.005).length;

  // Terms: every quarter you entered, even ones newer than the published SET data
  // (those classes are compared against all sections of the course).
  const termGroups = groupBy(
    results.filter((r) => r.entry.term),
    (r) => r.entry.term!,
  );
  const terms: TermSummary[] = [...termGroups.entries()]
    .map(([key, classes]) => ({
      key,
      ...termFromKey(key),
      classes,
      units: sum(classes.map((c) => c.entry.units)),
      gpa: wmean(classes.filter((c) => c.points != null).map((c) => [c.points, c.entry.units])),
      typical: wmean(classes.filter((c) => c.points != null).map((c) => [c.classGpa, c.entry.units])),
      hours: sum(classes.map((c) => c.hours ?? 0)),
      harderThan: wmean(classes.map((c) => [c.harderThan, c.entry.units])),
    }))
    .sort((a, b) => a.order - b.order);
  const busiest = [...terms].sort((a, b) => b.hours - a.hours)[0];
  const hardestTerm = [...terms].filter((t) => t.harderThan != null).sort((a, b) => b.harderThan! - a.harderThan!)[0];

  // Departments.
  const depts = [...groupBy(results, (r) => r.course.unit.id).values()]
    .map((list) => ({
      unit: list[0].course.unit,
      classes: list,
      units: sum(list.map((c) => c.entry.units)),
      gpa: wmean(list.filter((c) => c.points != null).map((c) => [c.points, c.entry.units])),
      typical: wmean(list.filter((c) => c.points != null).map((c) => [c.classGpa, c.entry.units])),
    }))
    .sort((a, b) => b.units - a.units);

  // Your grade mix vs. what students in your classes typically got (each class weighted equally).
  const mine = [0, 0, 0, 0, 0, 0, 0];
  const typicalMix = [0, 0, 0, 0, 0, 0, 0];
  results.forEach((r) => {
    mine[gradeBucket(r.entry.grade)] += 1;
    const t = sum(r.agg.actualGrades);
    if (t) r.agg.actualGrades.forEach((v, i) => (typicalMix[i] += v / t));
  });

  const byPct = [...letter].filter((r) => r.percentile != null).sort((a, b) => b.percentile! - a.percentile!);
  const aced = letter.filter((r) => gradeBucket(r.entry.grade) === 0).sort((a, b) => a.classGpa! - b.classGpa!);
  const byDifficulty = [...results].filter((r) => r.classGpa != null).sort((a, b) => a.classGpa! - b.classGpa!);
  const byHours = [...results].filter((r) => r.hours != null).sort((a, b) => b.hours! - a.hours!);

  return {
    count: results.length,
    letterCount: letter.length,
    /** GPA over every letter-graded class you entered, including ones without SET data. */
    overallGpa,
    totalCount: entries.length,
    totalUnits: sum(entries.map((e) => e.units)),
    unmatched,
    units: sum(results.map((r) => r.entry.units)),
    gpa,
    typical,
    delta: gpa != null && typical != null ? gpa - typical : null,
    percentile,
    topShare,
    harderThan,
    heavierThan,
    avgHours,
    beat,
    terms,
    busiest,
    hardestTerm,
    depts,
    mine,
    typicalMix,
    highlights: pickHighlights(byPct, aced, byDifficulty, byHours),
    campusGpa: campus?.campusGpa ?? null,
    campusHours: campus?.campusHours ?? null,
  };
}
export type TranscriptSummary = ReturnType<typeof summarize>;

/** Each highlight card should feature a different class where possible. */
function pickHighlights(byPct: ClassResult[], aced: ClassResult[], byDifficulty: ClassResult[], byHours: ClassResult[]) {
  const used = new Set<ClassResult>();
  const take = (list: (ClassResult | undefined)[]) => {
    const pick = list.find((r) => r && !used.has(r)) ?? list.find(Boolean);
    if (pick) used.add(pick);
    return pick;
  };
  const best = take(byPct);
  const toughestAced = take(aced);
  const hardest = take(byDifficulty);
  const roughest = byPct.length > 1 ? take([...byPct].reverse()) : undefined;
  const heaviest = take(byHours);
  const easiest = byDifficulty.length > 1 ? take([...byDifficulty].reverse()) : undefined;
  return { best, toughestAced, hardest, roughest, heaviest, easiest };
}

/** A plausible sample transcript built from real, well-evaluated courses. */
export const SAMPLE_TRANSCRIPT = `Fall Quarter 2023
CSE 8A   Intro to Programming 1      4.00  A
MATH 20A Calculus for Science & Engr 4.00  B+
CAT 1    Culture, Art & Technology   4.00  A-
Winter Quarter 2024
CSE 8B   Intro to Programming 2      4.00  A-
MATH 20B Calculus for Science & Engr 4.00  B
CHEM 6A  General Chemistry I         4.00  B-
Spring Quarter 2024
CSE 12   Basic Data Struct & OO      4.00  A
MATH 18  Linear Algebra              4.00  B+
CSE 15L  Software Tools Lab          2.00  A
Fall Quarter 2024
CSE 21   Math for Algorithms         4.00  B+
CSE 30   Computer Organization       4.00  A-
COGS 9   Intro to Data Science       4.00  A
Winter Quarter 2025
CSE 100  Advanced Data Structures    4.00  B
CSE 101  Design & Analysis of Algo   4.00  B+
MATH 183 Statistical Methods         4.00  A-`;
