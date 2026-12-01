import type { Metadata } from "next";
import Link from "next/link";
import { getPublicImpactStats } from "@/lib/public-stats";
import { HomeSections } from "@/components/marketing/home-sections";
import { ImpactStats } from "@/components/marketing/impact-stats";
import { TreeJourney } from "@/components/marketing/tree-journey";
import { fetchPublicBlogPage } from "@/lib/blog-api";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Grow Wealth. Watch It Grow. | AgarTrack",
  description: "Follow agarwood plantation progress with field measurements, tree histories, and transparent public QR records. Investments carry risk; projections are estimates."
};

export default async function MarketingHomePage() {
  const [{ stats, isLive }, blogPage] = await Promise.all([
    getPublicImpactStats(),
    fetchPublicBlogPage({ pageSize: 3 })
  ]);

  return (
    <main id="main">
      <section className="relative min-h-[calc(100svh-76px)] overflow-hidden px-5 pb-20 pt-16 md:px-10 md:pb-28 md:pt-24">
        <div aria-hidden="true" className="marketing-grid absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-36 top-12 h-[32rem] w-[32rem] rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.05fr_.95fr] lg:gap-10">
          <div className="max-w-3xl">
            <p className="mb-7 inline-flex items-center gap-2 rounded-full border border-agar-emerald/25 bg-agar-emerald/[0.07] px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.2em] text-emerald-200">
              <span aria-hidden="true" className="marketing-pulse h-1.5 w-1.5 rounded-full bg-agar-emerald shadow-[0_0_14px_#10b981]" />
              A living record of every tree
            </p>
            <h1 className="marketing-display max-w-3xl text-[clamp(3.35rem,6.4vw,7.25rem)] font-medium leading-[0.94] tracking-[-0.075em] text-[#f4f6ef]">
              Grow wealth.<br />
              <span className="bg-gradient-to-r from-emerald-300 via-emerald-400 to-agar-amber bg-clip-text text-transparent">Watch it grow.</span>
            </h1>
            <p className="mt-8 max-w-xl text-base leading-7 text-agar-muted md:text-lg md:leading-8">
              A clearer way to follow agarwood plantation progress. See field updates, growth measurements, and the story behind each tree—over time.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link className="marketing-button inline-flex items-center gap-3 rounded-full bg-agar-emerald px-6 py-3.5 text-sm font-semibold text-[#04120b]" href="#tree-journey">
                Explore the journey <span aria-hidden="true">↓</span>
              </Link>
              <Link className="inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-3.5 text-sm font-medium text-white transition-colors hover:border-white/30 hover:bg-white/[0.04]" href="/login">
                Investor login <span aria-hidden="true">↗</span>
              </Link>
            </div>
            <div className="mt-14 flex items-center gap-4 border-t border-white/10 pt-5 text-xs text-agar-muted">
              <span aria-hidden="true" className="h-px w-8 bg-agar-amber" />
              Built around field records, not promises
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[540px] lg:ml-auto">
            <div aria-hidden="true" className="absolute -inset-8 rounded-full bg-emerald-400/[0.08] blur-3xl" />
            <div className="marketing-glass relative overflow-hidden rounded-[2rem] p-5 md:p-7">
              <div aria-hidden="true" className="absolute -right-20 -top-20 h-56 w-56 rounded-full border border-agar-emerald/10" />
              <div aria-hidden="true" className="absolute -right-12 -top-12 h-40 w-40 rounded-full border border-agar-amber/10" />
              <div className="relative flex items-start justify-between gap-5">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-agar-muted">Growth overview</p>
                  <h2 className="marketing-display mt-2 text-2xl tracking-tight text-white">A tree, over time</h2>
                </div>
                <span className="rounded-full border border-agar-amber/20 bg-agar-amber/[0.08] px-3 py-1.5 text-[10px] uppercase tracking-wider text-amber-200">Illustrative</span>
              </div>
              <div className="mt-8 grid grid-cols-[1fr_auto] items-end gap-3">
                <div>
                  <p className="text-xs text-agar-muted">Height (cm)</p>
                  <p className="marketing-display mt-1 text-4xl font-medium tracking-tight text-white">Growth <span className="text-agar-emerald">in view</span></p>
                </div>
                <p className="pb-1 text-xs text-agar-muted">Year 0 <span className="px-1 text-agar-amber">→</span> Year 5</p>
              </div>
              <div className="mt-3 rounded-2xl border border-white/[0.06] bg-[#07100c]/45 px-2 py-4">
                <svg aria-label="Illustrative tree height trend rising over five years" className="h-44 w-full overflow-visible" preserveAspectRatio="none" role="img" viewBox="0 0 460 180">
                  <defs>
                    <linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity=".23" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="chartStroke" x1="0" x2="1">
                      <stop offset="0%" stopColor="#10b981" />
                      <stop offset="100%" stopColor="#f5b942" />
                    </linearGradient>
                  </defs>
                  {[35, 75, 115, 155].map((y) => <line key={y} stroke="rgba(230,245,235,.08)" strokeDasharray="3 7" x1="8" x2="450" y1={y} y2={y} />)}
                  <path d="M10 150 C45 145 58 133 91 137 S141 117 174 119 S228 90 262 100 S317 64 348 71 S404 34 450 27 L450 165 L10 165Z" fill="url(#chartFill)" />
                  <path d="M10 150 C45 145 58 133 91 137 S141 117 174 119 S228 90 262 100 S317 64 348 71 S404 34 450 27" fill="none" stroke="url(#chartStroke)" strokeLinecap="round" strokeWidth="3" />
                  {[["10", "150"], ["91", "137"], ["174", "119"], ["262", "100"], ["348", "71"], ["450", "27"]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} fill="#07100c" r="4" stroke="#50d5a1" strokeWidth="2" />)}
                </svg>
                <div aria-hidden="true" className="mt-1 flex justify-between px-2 text-[10px] text-agar-muted"><span>Planting</span><span>12 mo</span><span>24 mo</span><span>36 mo</span><span>48 mo</span><span>60 mo</span></div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full border border-agar-emerald/20 bg-agar-emerald/[0.08] text-agar-emerald" aria-hidden="true">↗</span>
                  <div><p className="text-xs font-medium text-white">Measured in the field</p><p className="mt-1 text-[10px] text-agar-muted">Illustrative demo visualization</p></div>
                </div>
                <span className="text-xs text-agar-muted">Height · Diameter · Health</span>
              </div>
            </div>
            <div className="marketing-glass absolute -bottom-8 -left-3 hidden items-center gap-3 rounded-2xl px-4 py-3 sm:flex md:-left-9">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-agar-amber/10 text-agar-amber" aria-hidden="true">◎</span>
              <div><p className="text-xs font-medium text-white">One tree at a time</p><p className="mt-1 text-[10px] text-agar-muted">Updates you can follow</p></div>
            </div>
          </div>
        </div>
        <div className="relative mx-auto mt-20 flex max-w-7xl items-center justify-between border-t border-white/[0.08] pt-5 text-[10px] uppercase tracking-[0.18em] text-agar-muted/80 md:mt-28">
          <span>Field notes</span><span>Plantation data</span><span>Tree by tree</span><span className="hidden sm:inline">Long view, clear records</span>
        </div>
      </section>
      <TreeJourney />
      <ImpactStats isLive={isLive} stats={stats} />
      <HomeSections posts={blogPage?.items ?? []} />
    </main>
  );
}
