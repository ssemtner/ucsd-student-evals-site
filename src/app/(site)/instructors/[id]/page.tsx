import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { api, NotFoundError } from "@/lib/api";
import { displayName } from "@/lib/evals";
import { InstructorView } from "@/components/views/instructor-view";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  const n = Number(id);
  if (!Number.isInteger(n)) notFound();
  try {
    return await api.instructor(n);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const ins = await load((await params).id);
  return { title: displayName(ins.name) };
}

export default async function InstructorPage({ params }: Props) {
  const [instructor, stats] = await Promise.all([load((await params).id), api.stats().catch(() => null)]);
  return <InstructorView instructor={instructor} campus={stats?.summary ?? null} />;
}
