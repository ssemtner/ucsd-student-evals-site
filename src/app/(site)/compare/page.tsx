import type { Metadata } from "next";
import { api, NotFoundError } from "@/lib/api";
import type { CourseDetail } from "@/lib/types";
import { MAX_ITEMS, parseItems } from "@/lib/compare";
import { CourseCompareView } from "@/components/views/course-compare-view";

export const metadata: Metadata = { title: "Compare courses" };

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const items = parseItems((await searchParams).c).slice(0, MAX_ITEMS);
  const slugs = [...new Set(items.map((i) => i.slug))];
  const loaded = await Promise.all(
    slugs.map((s) =>
      api.course(s).catch((e) => {
        if (e instanceof NotFoundError) return null;
        throw e;
      }),
    ),
  );
  const courses: Record<string, CourseDetail> = {};
  slugs.forEach((s, i) => {
    const c = loaded[i];
    if (c && c.sections.length) courses[s] = c;
  });
  return <CourseCompareView items={items.filter((i) => courses[i.slug])} courses={courses} />;
}
