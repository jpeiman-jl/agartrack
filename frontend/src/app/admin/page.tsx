"use client";

import { useQuery } from "@tanstack/react-query";
import { EmptyState, ErrorState, LoadingState } from "@/components/async-state";
import { api } from "@/lib/api";
import type { DashboardSummary } from "@/lib/types";
import Link from "next/link";

const cards = [
  ["Investors", "total_investors", "/admin/investors"],
  ["Plots", "total_plots", "/admin/plots"],
  ["Trees", "total_trees", "/admin/trees"]
] as const;

export default function AdminDashboard() {
  const query = useQuery({ queryKey: ["admin-dashboard"], queryFn: () => api<DashboardSummary>("/dashboard/admin") });
  if (query.isPending) return <div className="mx-auto max-w-7xl px-5 py-8"><LoadingState label="Loading plantation overview..." /></div>;
  if (query.error) return <div className="mx-auto max-w-7xl px-5 py-8"><ErrorState error={query.error} /></div>;
  const data = query.data;
  return (
    <>
      <main className="mx-auto max-w-7xl px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-sm font-semibold uppercase tracking-widest text-leaf">Operations</p><h1 className="mt-1 text-3xl font-bold text-forest">Plantation overview</h1></div>
          <Link className="rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white" href="/admin/trees">Add or manage trees</Link>
        </div>
        <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(([label, key, href]) => (
            <Link className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm" href={href} key={key}>
              <p className="text-sm text-stone-500">{label}</p><p className="mt-2 text-3xl font-bold text-forest">{data[key] ?? 0}</p>
            </Link>
          ))}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-stone-500">Average monthly height growth</p>
            <p className="mt-2 text-3xl font-bold text-forest">{data.average_growth_rate_cm_month?.toFixed(1) ?? "—"} <span className="text-base font-medium">cm</span></p>
          </div>
        </section>
        <section className="mt-8 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Needs attention</h2>
            <div className="mt-4 space-y-3">
              {data.trees_needing_attention?.length ? data.trees_needing_attention.map((tree) => (
                <Link className="flex items-center justify-between rounded-lg bg-amber-50 px-4 py-3 text-sm" href={`/admin/trees/${tree.id}`} key={tree.id}>
                  <span className="font-semibold">{tree.code}</span><span className="text-amber-900">{tree.suggestions?.[0]?.message ?? "Review latest update"}</span>
                </Link>
              )) : <EmptyState>No trees currently flagged.</EmptyState>}
            </div>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="text-lg font-bold text-forest">Recent growth updates</h2>
            <div className="mt-4 space-y-3">
              {data.recent_updates?.length ? data.recent_updates.map((record) => (
                <div className="flex justify-between rounded-lg bg-stone-50 px-4 py-3 text-sm" key={record.id}>
                  <span>{new Date(record.measured_at).toLocaleDateString()}</span><span>{record.height_cm} cm · {record.health_status}</span>
                </div>
              )) : <EmptyState>No growth updates have been recorded.</EmptyState>}
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
