import type { ReactNode } from "react";
import Link from "next/link";
import { Inter, Space_Grotesk } from "next/font/google";
import { MarketingNav } from "@/components/marketing/marketing-nav";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap"
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap"
});

export default function MarketingLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className={`marketing-shell ${inter.variable} ${spaceGrotesk.variable}`}>
      <a className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-agar-paper focus:px-4 focus:py-3 focus:text-agar-ink" href="#main">
        Skip to content
      </a>
      <MarketingNav />
      {children}
      <footer className="border-t border-white/10 px-5 py-10 md:px-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div>
            <Link href="/" className="marketing-display text-lg font-semibold tracking-tight text-white">agartrack<span className="text-agar-emerald">.</span></Link>
            <p className="mt-2 max-w-sm text-sm leading-6 text-agar-muted">A clearer view of every tree, from the field to your screen.</p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <Link className="marketing-link" href="/about">About</Link>
            <Link className="marketing-link" href="/blog">Blog</Link>
            <Link className="marketing-link" href="/login">Investor login</Link>
          </div>
          <p className="max-w-md text-xs leading-5 text-agar-muted md:text-right">Investments carry risk. Growth projections are estimates and are not a guarantee of future performance.</p>
        </div>
        <p className="mx-auto mt-8 max-w-7xl text-xs text-agar-muted/70">© {new Date().getFullYear()} AgarTrack. Built for long-term visibility.</p>
      </footer>
    </div>
  );
}
