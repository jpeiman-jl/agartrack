"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const links = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/blog", label: "Blog" }
];

function BrandMark() {
  return (
    <svg aria-hidden="true" className="h-8 w-8" fill="none" viewBox="0 0 36 36">
      <path d="M18 30V16" stroke="#10B981" strokeLinecap="round" strokeWidth="1.8" />
      <path d="M18 22c-7 0-11-3.5-11-8.5 6.5 0 10.2 2.5 11 8.5Z" fill="rgba(16,185,129,.25)" stroke="#10B981" strokeWidth="1.3" />
      <path d="M18 17c0-6 4-10 10-10 0 5.5-3.5 9.5-10 10Z" fill="rgba(16,185,129,.18)" stroke="#10B981" strokeWidth="1.3" />
      <circle cx="18" cy="31" r="2" fill="#F5B942" />
    </svg>
  );
}

export function MarketingNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const updateScrollState = () => setScrolled(window.scrollY > 12);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  return (
    <header className={`sticky top-0 z-50 border-b transition-colors duration-300 ${scrolled || menuOpen ? "border-white/10 bg-[#07100c]/90 shadow-[0_8px_32px_rgba(0,0,0,.18)] backdrop-blur-xl" : "border-transparent bg-[#07100c]/45 backdrop-blur-md"}`}>
      <nav aria-label="Main navigation" className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 md:px-10">
        <Link aria-label="AgarTrack home" className="flex items-center gap-2.5" href="/">
          <BrandMark />
          <span className="marketing-display text-xl font-semibold tracking-[-0.06em] text-white">agartrack<span className="text-agar-emerald">.</span></span>
        </Link>
        <div className="hidden items-center gap-9 md:flex">
          {links.map(({ href, label }) => <Link className="marketing-link text-sm" href={href} key={href}>{label}</Link>)}
          <Link className="marketing-link text-sm" href="/login">Investor Login</Link>
          <Link className="marketing-button rounded-full border border-agar-emerald/40 bg-agar-emerald px-5 py-2.5 text-sm font-semibold text-[#04120b] hover:bg-emerald-300" href="/#tree-journey">Get Started <span aria-hidden="true">↗</span></Link>
        </div>
        <button
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          className="marketing-menu-toggle relative z-[60] grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white md:hidden"
          onClick={() => setMenuOpen((open) => !open)}
          type="button"
        >
          <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
          <span aria-hidden="true" className="flex w-5 flex-col gap-1.5">
            <span className={`h-px bg-current transition-transform ${menuOpen ? "translate-y-[4px] rotate-45" : ""}`} />
            <span className={`h-px bg-current transition-transform ${menuOpen ? "-translate-y-[3px] -rotate-45" : ""}`} />
          </span>
        </button>
      </nav>
      <div
        aria-hidden={!menuOpen}
        aria-label="Mobile navigation"
        aria-modal={menuOpen || undefined}
        className={`fixed inset-0 z-50 flex min-h-screen flex-col justify-center bg-[#07100c] px-8 transition duration-300 md:hidden ${menuOpen ? "visible opacity-100" : "invisible opacity-0"}`}
        role={menuOpen ? "dialog" : undefined}
      >
        <p className="mb-8 text-xs uppercase tracking-[0.24em] text-agar-emerald">Explore AgarTrack</p>
        <div className="flex flex-col items-start gap-5">
          {links.map(({ href, label }, index) => (
            <Link className="marketing-display text-5xl font-medium tracking-[-0.06em] text-white" href={href} key={href} onClick={() => setMenuOpen(false)}>
              <span className="mr-3 align-middle font-sans text-xs text-agar-amber">0{index + 1}</span>{label}
            </Link>
          ))}
          <Link className="marketing-display text-5xl font-medium tracking-[-0.06em] text-white" href="/login" onClick={() => setMenuOpen(false)}>Investor Login</Link>
        </div>
        <Link className="marketing-button mt-10 inline-flex w-fit items-center gap-3 rounded-full bg-agar-emerald px-6 py-3 font-semibold text-[#04120b]" href="/#tree-journey" onClick={() => setMenuOpen(false)}>Get Started <span aria-hidden="true">↗</span></Link>
      </div>
    </header>
  );
}
