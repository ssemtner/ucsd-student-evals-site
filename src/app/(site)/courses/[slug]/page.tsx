import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { api, NotFoundError } from "@/lib/api";
import { courseTitle, displayCode } from "@/lib/evals";
import { CourseView } from "@/components/views/course-view";

type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  try {
    return await api.course(decodeURIComponent(slug));
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await load((await params).slug);
  return { title: `${displayCode(course.code)} ${courseTitle(course.name)}` };
}

export default async function CoursePage({ params }: Props) {
  const course = await load((await params).slug);
  if (!course.sections.length) notFound();
  return <CourseView course={course} />;
}
