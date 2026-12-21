import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HoverTipProvider } from "@/components/charts/hover-tip";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Triton Evals", template: "%s · Triton Evals" },
  description: "Grade distributions, ratings and workload from UC San Diego's Student Evaluations of Teaching.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#08101d" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh font-sans">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider delayDuration={150}>
            <HoverTipProvider>{children}</HoverTipProvider>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
