import Link from "next/link";
import { Logo } from "./logo";
import { SearchCommand } from "./search-command";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-lg supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="shrink-0">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 text-sm md:flex">
          <Link href="/departments" className="rounded-md px-2.5 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
            Departments
          </Link>
          <Link href="/instructors" className="rounded-md px-2.5 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
            Instructors
          </Link>
          <Link href="/compare" className="rounded-md px-2.5 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
            Compare
          </Link>
          <Link href="/transcript" className="rounded-md px-2.5 py-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
            My classes
          </Link>
        </nav>
        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
          <div className="min-w-0 flex-1 sm:flex-none">
            <SearchCommand />
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
