import type { ReactNode } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";

export default function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <AppHeader />
      <div className="mx-auto max-w-7xl px-5 py-8">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-leaf">Management</p>
            <h1 className="mt-1 text-3xl font-bold text-forest">Admin workspace</h1>
          </div>
          <nav className="flex flex-wrap gap-2 text-sm">
            {[["Dashboard", "/admin"], ["Investors", "/admin/investors"], ["Plots", "/admin/plots"], ["Trees", "/admin/trees"], ["QR labels", "/admin/qr"], ["Blog", "/admin/blog"], ["Settings", "/admin/settings"]].map(([label, href]) => (
              <Link className="rounded-full border border-stone-300 bg-white px-3 py-2 hover:border-leaf" href={href} key={href}>{label}</Link>
            ))}
          </nav>
        </div>
        {children}
      </div>
    </>
  );
}
