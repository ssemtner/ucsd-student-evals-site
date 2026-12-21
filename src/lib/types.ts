// Shapes returned by the ucsd-student-evals API (v1).

export type Ref = { id: number; name: string };

export type TermRef = { id: number; name: string; order: number };

export type CourseRef = { code: string; name: string; unit: Ref };

/** Raw summed counts for a set of sections, plus derived metrics. */
export type Aggregate = {
  sections: number;
  enrollment: number;
  responses: number;
  /** Deduplicated grades received: [A, B, C, D, F, P, NP] */
  actualGrades: number[];
  /** Grades students expected: [A, B, C, D, F, P, NP] */
  expectedGrades: number[];
  /** Hours/week buckets 0-1 … 20+ (2024+ form) */
  hours: number[];
  /** Hours/week, 4 bands (2023 form) */
  legacyHours: number[];
  /** [always, usually, sometimes, seldom, never] */
  attendance: number[];
  /** 11 questions × [SA, A, N, D, SD, N/A] */
  ratings: number[][];
  gpa: number | null;
  expectedGpa: number | null;
  avgHours: number | null;
  rating: number | null;
  instructorRating: number | null;
  firstTerm: TermRef | null;
  lastTerm: TermRef | null;
};

export type Section = {
  sid: number;
  section: string;
  course: CourseRef;
  term: TermRef;
  instructor: Ref;
  enrollment: number;
  responses: number;
  ratings: number[][];
  attendance: number[];
  hours: number[];
  expectedGrades: number[];
  actualGrades: number[];
  /** Sections with an identical grades-received report share this id. */
  gradeGroup: number;
  gradeGroupSections: number;
  gradeGroupInstructors: number;
};

export type CourseDetail = {
  code: string;
  name: string;
  unit: Ref;
  summary: Aggregate;
  sections: Section[];
};

export type InstructorDetail = {
  id: number;
  name: string;
  summary: Aggregate;
  sections: Section[];
};

export type CourseSummary = {
  code: string;
  name: string;
  unit: Ref;
  instructors: number;
  summary: Aggregate;
};

export type InstructorSummary = {
  id: number;
  name: string;
  courses: number;
  summary: Aggregate;
};

export type UnitSummary = {
  id: number;
  name: string;
  courses: number;
  instructors: number;
  summary: Aggregate;
};

export type UnitDetail = {
  id: number;
  name: string;
  summary: Aggregate;
  courses: CourseSummary[];
  instructors: InstructorSummary[];
};

export type UnitRef = { id: number; name: string; courses: number; sections: number };

export type SearchResults = {
  courses: CourseSummary[];
  instructors: InstructorSummary[];
  units: UnitRef[];
};

export type Stats = {
  courses: number;
  instructors: number;
  units: number;
  terms: (TermRef & { sections: number })[];
  summary: Aggregate;
};

export type CourseStat = {
  code: string;
  unitId: number;
  sections: number;
  enrollment: number;
  gpa: number | null;
  avgHours: number | null;
  rating: number | null;
};
