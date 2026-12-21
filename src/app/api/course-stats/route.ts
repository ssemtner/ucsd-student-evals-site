import { NextResponse } from "next/server";
import { api } from "@/lib/api";

/**
 * Campus-wide course index as compact tuples: [code, enrollment, gpa, avgHours].
 * Used to rank a schedule's difficulty and workload against every UCSD course.
 */
export async function GET() {
  try {
    const stats = await api.courseStats();
    const rows = stats.map((c) => [c.code, c.enrollment, c.gpa, c.avgHours] as const);
    return NextResponse.json(rows, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch {
    return NextResponse.json({ error: "Upstream error" }, { status: 502 });
  }
}
