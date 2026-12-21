import { NextResponse, type NextRequest } from "next/server";
import { api } from "@/lib/api";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.slice(0, 80) ?? "";
  try {
    const results = await api.search(q, 8);
    return NextResponse.json(results, { headers: { "Cache-Control": "private, max-age=60" } });
  } catch {
    return NextResponse.json({ error: "Search failed" }, { status: 502 });
  }
}
