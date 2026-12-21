import { SiteHeader } from "@/components/site-header";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl px-4 pt-6 pb-20 sm:px-6 sm:pt-8">{children}</main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-muted-foreground sm:px-6">
          <span>
            Data from UC San Diego&apos;s Student Evaluations of Teaching (SET), 2023 onward. Not affiliated with UCSD.
          </span>
          <span>Grades received come from the registrar; everything else is from survey respondents.</span>
        </div>
      </footer>
    </>
  );
}
