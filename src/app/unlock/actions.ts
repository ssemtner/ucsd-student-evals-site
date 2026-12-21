"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, ACCESS_MAX_AGE, accessPin, accessToken, safeEqual } from "@/lib/access";

// Basic in-memory brute-force protection: 8 wrong attempts per IP per 15 minutes.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;
const attempts = new Map<string, { count: number; resetAt: number }>();

export type UnlockState = { error?: string };

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/";
}

export async function unlock(_: UnlockState, form: FormData): Promise<UnlockState> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const now = Date.now();
  const entry = attempts.get(ip);
  if (entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS) {
    const mins = Math.ceil((entry.resetAt - now) / 60000);
    return { error: `Too many attempts. Try again in ${mins} min.` };
  }

  const pin = String(form.get("pin") ?? "");
  if (!safeEqual(pin, accessPin())) {
    await new Promise((r) => setTimeout(r, 400));
    const e = entry && entry.resetAt > now ? entry : { count: 0, resetAt: now + WINDOW_MS };
    e.count++;
    attempts.set(ip, e);
    return { error: "That code didn't work." };
  }

  attempts.delete(ip);
  (await cookies()).set(ACCESS_COOKIE, await accessToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: ACCESS_MAX_AGE,
    path: "/",
  });
  redirect(safeNext(form.get("next")));
}
