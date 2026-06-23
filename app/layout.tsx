import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import { getDataSource } from "@/lib/dataSource";
import { loadConfig } from "@/lib/config";
import { shortDate } from "@/lib/format";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { company } = loadConfig();
  return {
    title: `AI CEO · ${company}`,
    description: `The autonomous AI C-suite running ${company}.`,
  };
}

// File reads are fast but live — never cache the shell.
export const dynamic = "force-dynamic";

async function loadShell() {
  const { company, northStar, theme } = loadConfig();
  let snapshotDate: string | null = null;
  try {
    snapshotDate = (await getDataSource().getMetrics()).snapshotDate ?? null;
  } catch {
    /* no snapshot yet (e.g. before onboarding) */
  }
  return { company, northStar, theme, snapshotDate };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { company, northStar, snapshotDate, theme } = await loadShell();
  const themeVars = `:root{--color-brand:${theme.brand};--color-brand-bright:${theme.brandBright};--color-brand-deep:${theme.brandDeep};}`;

  return (
    <html lang="en" className={poppins.className}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeVars }} />
      </head>
      <body>
        <div className="flex min-h-screen">
          {/* Sidebar */}
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-hairline/70 bg-panel/60 py-6 backdrop-blur lg:flex">
            <div className="px-6">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok/70" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-ok" />
                </span>
                <span className="text-sm font-semibold tracking-tight text-ink">AI&nbsp;CEO</span>
                <span className="text-[11px] font-medium uppercase tracking-widest text-ink-faint">
                  Mission&nbsp;Control
                </span>
              </div>
              <p className="mt-4 text-xs text-ink-faint">Company</p>
              <p className="text-lg font-semibold text-ink">{company}</p>
            </div>

            <div className="mt-7 flex-1">
              <Nav />
            </div>

            <div className="mt-6 space-y-3 px-6">
              <div className="rounded-2xl border border-hairline bg-panel p-3">
                <p className="eyebrow">North star</p>
                <p className="mt-1 text-xs leading-snug text-ink-soft">{northStar}</p>
              </div>
              <p className="text-[11px] text-ink-faint">
                {snapshotDate ? `Snapshot ${shortDate(snapshotDate)}` : "Snapshot unavailable"}
                <br />
                Powered by the Claude Agent SDK
              </p>
            </div>
          </aside>

          {/* Main */}
          <main className="min-w-0 flex-1">
            {/* Mobile brand bar */}
            <div className="flex items-center justify-between border-b border-hairline px-5 py-4 lg:hidden">
              <span className="text-sm font-semibold text-ink">AI CEO · {company}</span>
              <span className="h-2.5 w-2.5 rounded-full bg-ok" />
            </div>
            <div className="mx-auto max-w-[1200px] px-5 py-8 sm:px-8 lg:py-12">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
