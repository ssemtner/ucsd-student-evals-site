import type { Metadata } from "next";
import { api } from "@/lib/api";
import { DepartmentsView } from "@/components/views/departments-view";

// Rendered per request (data is cached for 10 min) so builds don't depend on the API.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Departments" };

export default async function DepartmentsPage() {
  const units = await api.units();
  return <DepartmentsView units={units} />;
}
