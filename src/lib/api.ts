import "server-only";

import type {
  CourseDetail,
  CourseStat,
  InstructorDetail,
  InstructorSummary,
  SearchResults,
  Stats,
  UnitDetail,
  UnitSummary,
} from "./types";

const ROOT = process.env.API_ROOT;
const KEY = process.env.API_KEY;

export class NotFoundError extends Error {}

async function get<T>(path: string, revalidate = 600): Promise<T> {
  if (!ROOT) throw new Error("API_ROOT is not set");
  const res = await fetch(`${ROOT}${path}`, {
    headers: { Authorization: `Bearer ${KEY}` },
    next: { revalidate },
  });
  if (res.status === 404) throw new NotFoundError(path);
  if (!res.ok) throw new Error(`API ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

export const api = {
  stats: () => get<Stats>("/stats"),
  search: (q: string, limit = 8) =>
    get<SearchResults>(`/search?q=${encodeURIComponent(q)}&limit=${limit}`, 300),
  course: (code: string) => get<CourseDetail>(`/courses/${encodeURIComponent(code)}`),
  instructor: (id: number) => get<InstructorDetail>(`/instructors/${id}`),
  instructors: (q = "", page = 1, perPage = 50) =>
    get<InstructorSummary[]>(
      `/instructors?q=${encodeURIComponent(q)}&page=${page}&per_page=${perPage}`,
    ),
  units: () => get<UnitSummary[]>("/units"),
  courseStats: () => get<CourseStat[]>("/course-stats"),
  unit: (id: number) => get<UnitDetail>(`/units/${id}`),
};
