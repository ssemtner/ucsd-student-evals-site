import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-7", className)} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-[#182b49] dark:fill-[#1d3a66]" />
      <rect x="14" y="34" width="9" height="16" rx="3" fill="#5ea5d6" />
      <rect x="27.5" y="24" width="9" height="26" rx="3" fill="#ffffff" />
      <rect x="41" y="14" width="9" height="36" rx="3" fill="#00a3e0" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-tight">
        Triton <span className="text-brand">Evals</span>
      </span>
    </span>
  );
}
