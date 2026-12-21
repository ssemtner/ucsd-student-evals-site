import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { api, NotFoundError } from "@/lib/api";
import { DepartmentView } from "@/components/views/department-view";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  const n = Number(id);
  if (!Number.isInteger(n)) notFound();
  try {
    return await api.unit(n);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await load((await params).id)).name };
}

export default async function DepartmentPage({ params }: Props) {
  const [unit, stats] = await Promise.all([load((await params).id), api.stats().catch(() => null)]);
  return <DepartmentView unit={unit} campus={stats?.summary ?? null} />;
}
