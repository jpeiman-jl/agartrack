"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { EmptyState, ErrorState, LoadingState } from "@/components/async-state";
import { ResourceTable } from "@/components/resource-table";
import { api } from "@/lib/api";
import type { Paginated, Tree } from "@/lib/types";

export default function InvestorDashboard() {
  const query = useQuery({ queryKey: ["my-trees"], queryFn: () => api<Tree[] | Paginated<Tree>>("/trees/mine") });
  if (query.isPending) return <LoadingState label="Loading your trees..." />;
  if (query.error) return <ErrorState error={query.error} />;
  const trees = Array.isArray(query.data) ? query.data : query.data.items;
  const ageAverage = trees.length
    ? trees.reduce((sum, tree) => sum + (tree.age_years ?? 0), 0) / trees.length
    : 0;
  const healthCounts = trees.reduce<Record<string, number>>((acc, tree) => {
    const status = tree.latest_record?.health_status ?? "not measured";
    acc[status] = (acc[status] ?? 0) + 1;
    return acc;
  }, {});
  const columns = [
    { key: "code", label: "Tree", render: (tree: Tree) => tree.code },
    { key: "plot", label: "Plot", render: (tree: Tree) => tree.plot?.name ?? "—" },
    { key: "age", label: "Planted", render: (tree: Tree) => new Date(tree.planting_date).toLocaleDateString() },
    { key: "height", label: "Latest height", render: (tree: Tree) => tree.latest_record ? `${tree.latest_record.height_cm} cm` : "No updates" },
    { key: "health", label: "Health", render: (tree: Tree) => tree.latest_record?.health_status ?? "—" }
  ];
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5"><p className="text-sm text-stone-500">Trees in your portfolio</p><p className="mt-2 text-3xl font-bold text-forest">{trees.length}</p></div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5"><p className="text-sm text-stone-500">Average tree age</p><p className="mt-2 text-3xl font-bold text-forest">{ageAverage.toFixed(1)} <span className="text-base font-medium">years</span></p></div>
        <div className="rounded-2xl border border-stone-200 bg-white p-5"><p className="text-sm text-stone-500">Health overview</p><p className="mt-2 text-sm font-semibold text-forest">{Object.entries(healthCounts).map(([health, count]) => `${count} ${health}`).join(" · ") || "No measurements"}</p></div>
      </section>
      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold text-forest">Your trees</h2>
        {trees.length ? <ResourceTable rows={trees} columns={columns} detailHref={(tree) => `/dashboard/trees/${tree.id}`} /> : <EmptyState>No trees have been assigned to your account yet.</EmptyState>}
      </section>
      <section className="mt-8">
        <h2 className="mb-3 text-xl font-bold text-forest">Recent suggestions</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {trees.flatMap((tree) => (tree.suggestions ?? []).map((suggestion) => (
            <Link className="rounded-xl border border-stone-200 bg-white p-4" href={`/dashboard/trees/${tree.id}`} key={`${tree.id}-${suggestion.code}`}>
              <p className="font-semibold text-forest">{tree.code}</p><p className="mt-1 text-sm text-stone-600">{suggestion.investor_message ?? suggestion.message}</p>
            </Link>
          )))}
        </div>
      </section>
    </>
  );
}
