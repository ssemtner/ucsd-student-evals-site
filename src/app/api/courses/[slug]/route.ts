import { NextResponse, type NextRequest } from "next/server";
import { api, NotFoundError } from "@/lib/api";

/** Course detail for client-side features (the transcript page). Behind the PIN like everything else. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const course = await api.course(decodeURIComponent(slug).slice(0, 40));
    return NextResponse.json(course, { headers: { "Cache-Control": "private, max-age=600" } });
  } catch (e) {
    if (e instanceof NotFoundError) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ error: "Upstream error" }, { status: 502 });
  }
}
