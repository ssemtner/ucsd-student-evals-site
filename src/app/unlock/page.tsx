import type { Metadata } from "next";
import { LogoMark } from "@/components/logo";
import { UnlockForm } from "./unlock-form";

export const metadata: Metadata = { title: "Enter access code" };

export default async function UnlockPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60 [background:radial-gradient(60%_50%_at_50%_0%,color-mix(in_srgb,var(--brand)_18%,transparent),transparent)]"
      />
      <div className="relative w-full max-w-sm rounded-2xl border bg-card p-8 text-center shadow-xl shadow-black/5">
        <LogoMark className="mx-auto size-12" />
        <h1 className="mt-5 text-xl font-semibold tracking-tight">Triton Evals</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Enter the 4-digit access code to continue.
        </p>
        <UnlockForm next={next ?? "/"} />
      </div>
    </main>
  );
}
