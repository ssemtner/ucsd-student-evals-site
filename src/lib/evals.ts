// Labels, formatting and client-side aggregation for SET data.
// Aggregation mirrors the API's `Aggregate` so filtered views match server numbers.

import type { Aggregate, Section, TermRef } from "./types";

export const GRADES = ["A", "B", "C", "D", "F", "P", "NP"] as const;
export const LETTER_GRADES = GRADES.slice(0, 5);
export const GRADE_COLORS = [
  "var(--grade-a)",
  "var(--grade-b)",
  "var(--grade-c)",
  "var(--grade-d)",
  "var(--grade-f)",
  "var(--grade-p)",
  "var(--grade-np)",
];
/** Label ink inside each grade color (light fills take dark ink). */
export const GRADE_INKS = ["#fff", "var(--ink-on-light)", "var(--ink-on-neutral)", "var(--ink-on-light)", "#fff", "#fff", "#fff"];
export const GRADE_NAMES = ["A", "B", "C", "D", "F", "Pass", "No pass"];

/** SET questions in the order the API returns them. */
export const QUESTIONS = [
  { short: "Class sessions helped me understand", full: "Class sessions helped me understand the course content.", group: "Course" },
  { short: "Assignments helped me understand", full: "Assignments (reading, homework, projects, etc.) helped me understand the course content.", group: "Course" },
  { short: "Exams were a fair measure", full: "Exams and other assessments were an appropriate measure of course learning outcomes.", group: "Course" },
  { short: "Timely, helpful feedback", full: "I received timely and helpful feedback in this course.", group: "Course" },
  { short: "Developed my understanding & skills", full: "The course developed my understanding and skills for the subject.", group: "Course" },
  { short: "Intellectually stimulating", full: "The course was intellectually stimulating and engaging.", group: "Course" },
  { short: "Communicated goals clearly", full: "The instructor effectively communicated course goals, learning outcomes, and expectations.", group: "Instructor" },
  { short: "Enough opportunities for help", full: "There were sufficient opportunities offered for me to get help when needed.", group: "Instructor" },
  { short: "Teaching methods helped me learn", full: "The instructor incorporated teaching methods that helped me learn.", group: "Instructor" },
  { short: "Arrived on time", full: "The instructor arrived on time to class sessions and office hours.", group: "Instructor" },
  { short: "Welcoming, supportive environment", full: "The instructor created a welcoming and supportive learning environment.", group: "Instructor" },
] as const;

export const LIKERT = ["Strongly agree", "Agree", "Neutral", "Disagree", "Strongly disagree"] as const;
export const LIKERT_COLORS = ["var(--likert-1)", "var(--likert-2)", "var(--likert-3)", "var(--likert-4)", "var(--likert-5)"];

export const ATTENDANCE = ["Always", "Usually", "Sometimes", "Seldom", "Never"] as const;
export const ATTENDANCE_COLORS = LIKERT_COLORS;
export const LIKERT_INKS = ["#fff", "var(--ink-on-light)", "var(--ink-on-neutral)", "var(--ink-on-light)", "#fff"];

export const HOURS = ["0–1", "2–3", "4–5", "6–7", "8–9", "10–11", "12–13", "14–15", "16–17", "18–19", "20+"] as const;
const HOURS_WEIGHTS = [0.5, 2.5, 4.5, 6.5, 8.5, 10.5, 12.5, 14.5, 16.5, 18.5, 21];
export const LEGACY_HOURS = ["≈0", "≈5", "≈10", "≈15+"] as const;
const LEGACY_HOURS_WEIGHTS = [0, 5, 10, 15];

export const SERIES = Array.from({ length: 8 }, (_, i) => `var(--series-${i + 1})`);

// ---------------------------------------------------------------------------
// Formatting

export const fmt = (x: number | null | undefined, digits = 2) =>
  x == null || Number.isNaN(x) ? "—" : x.toFixed(digits);
export const pct = (x: number | null | undefined, digits = 0) =>
  x == null || Number.isNaN(x) ? "—" : `${(x * 100).toFixed(digits)}%`;
export const num = (x: number) => x.toLocaleString("en-US");
export const compact = (x: number) =>
  x >= 10_000 ? `${(x / 1000).toFixed(x >= 100_000 ? 0 : 1)}K` : num(x);

/** "CSE|101" -> "CSE 101" */
export const displayCode = (code: string) => code.replace("|", " ");
/** "CSE|101" -> "cse-101" */
export const courseSlug = (code: string) => code.replace("|", "-").toLowerCase();
/** "CSE 101 - Design & Analysis" -> "Design & Analysis" */
export const courseTitle = (name: string) => name.split(" - ").slice(1).join(" - ") || name;
export const courseHref = (code: string) => `/courses/${courseSlug(code)}`;
export const instructorHref = (id: number) => `/instructors/${id}`;
export const unitHref = (id: number) => `/departments/${id}`;

/** "Jones, Miles E" -> "Miles Jones" */
export function displayName(name: string) {
  const [last, first] = name.split(", ");
  if (!first) return name;
  return `${first.split(" ")[0]} ${last}`;
}
/** "Jones, Miles E" -> "MJ" */
export function initials(name: string) {
  const d = displayName(name).split(" ");
  return (d[0][0] + (d.at(-1)?.[0] ?? "")).toUpperCase();
}

/** "Summer Session II 2025" -> "SS2 '25" */
export function shortTerm(name: string) {
  const year = name.match(/(\d{2})(\d{2})$/)?.[2] ?? "";
  const season = name.startsWith("Winter")
    ? "WI"
    : name.startsWith("Spring")
      ? "SP"
      : name.startsWith("Fall")
        ? "FA"
        : /^Summer Session (1|I)\b/.test(name)
          ? "S1"
          : name.startsWith("Summer")
            ? "S2"
            : "SPC";
  return `${season}${year}`;
}

export const sortTerms = <T extends { order: number }>(terms: T[]) =>
  [...terms].sort((a, b) => a.order - b.order);

export function uniqueTerms(sections: Section[]): TermRef[] {
  const m = new Map<number, TermRef>();
  sections.forEach((s) => m.set(s.term.id, s.term));
  return sortTerms([...m.values()]);
}

// ---------------------------------------------------------------------------
// Aggregation

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function gpa(g: number[]) {
  const den = g[0] + g[1] + g[2] + g[3] + g[4];
  return den > 0 ? (4 * g[0] + 3 * g[1] + 2 * g[2] + g[3]) / den : null;
}

export function likertMean(c: number[]) {
  const n = c[0] + c[1] + c[2] + c[3] + c[4];
  return n > 0 ? (5 * c[0] + 4 * c[1] + 3 * c[2] + 2 * c[3] + c[4]) / n : null;
}

export function likertAgree(c: number[]) {
  const n = c[0] + c[1] + c[2] + c[3] + c[4];
  return n > 0 ? (c[0] + c[1]) / n : null;
}

const mean = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? sum(v) / v.length : null;
};

function addInto(acc: number[], v: number[]) {
  if (v.length !== acc.length) return;
  for (let i = 0; i < acc.length; i++) acc[i] += v[i];
}

export function aggregate(sections: Section[]): Aggregate {
  const a: Aggregate = {
    sections: sections.length,
    enrollment: 0,
    responses: 0,
    actualGrades: Array(7).fill(0),
    expectedGrades: Array(7).fill(0),
    hours: Array(11).fill(0),
    legacyHours: Array(4).fill(0),
    attendance: Array(5).fill(0),
    ratings: Array.from({ length: 11 }, () => Array(6).fill(0)),
    gpa: null,
    expectedGpa: null,
    avgHours: null,
    rating: null,
    instructorRating: null,
    firstTerm: null,
    lastTerm: null,
  };
  const seen = new Set<number>();
  for (const s of sections) {
    a.enrollment += s.enrollment;
    a.responses += s.responses;
    if (!seen.has(s.gradeGroup)) {
      seen.add(s.gradeGroup);
      addInto(a.actualGrades, s.actualGrades);
    }
    addInto(a.expectedGrades, s.expectedGrades);
    addInto(a.hours, s.hours);
    addInto(a.legacyHours, s.hours);
    addInto(a.attendance, s.attendance);
    s.ratings.forEach((r, q) => addInto(a.ratings[q], r));
    if (!a.firstTerm || s.term.order < a.firstTerm.order) a.firstTerm = s.term;
    if (!a.lastTerm || s.term.order > a.lastTerm.order) a.lastTerm = s.term;
  }
  a.gpa = gpa(a.actualGrades);
  a.expectedGpa = gpa(a.expectedGrades);
  let hn = 0;
  let hs = 0;
  a.hours.forEach((n, i) => ((hn += n), (hs += n * HOURS_WEIGHTS[i])));
  a.legacyHours.forEach((n, i) => ((hn += n), (hs += n * LEGACY_HOURS_WEIGHTS[i])));
  a.avgHours = hn ? hs / hn : null;
  a.rating = mean(a.ratings.map(likertMean));
  a.instructorRating = mean(a.ratings.slice(6).map(likertMean));
  return a;
}

export function groupBy<T, K>(xs: T[], key: (x: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const x of xs) {
    const k = key(x);
    const list = m.get(k);
    if (list) list.push(x);
    else m.set(k, [x]);
  }
  return m;
}

/** Share of grade groups in `sections` that also cover sections not in the set. */
export function sharedGradeNote(sections: Section[]) {
  const groups = new Map<number, Section>();
  sections.forEach((s) => groups.set(s.gradeGroup, s));
  let shared = 0;
  groups.forEach((s) => {
    if (s.gradeGroupInstructors > 1) shared++;
  });
  return { groups: groups.size, shared };
}
