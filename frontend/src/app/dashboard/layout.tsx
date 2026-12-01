import type { ReactNode } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-7xl px-5 py-8">
        <div className="mb-7 flex items-end justify-between gap-4">
          <div><p className="text-sm font-semibold uppercase tracking-widest text-leaf">Investor portal</p><h1 className="mt-1 text-3xl font-bold text-forest">Your plantation</h1></div>
          <Link className="text-sm font-semibold text-forest underline" href="/dashboard">Overview</Link>
        </div>
        {children}
      </main>
    </>
  );
}
