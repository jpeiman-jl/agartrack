"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import Image from "next/image";
import { EmptyState, ErrorState, LoadingState } from "@/components/async-state";
import { TreeGrowthChart } from "@/components/tree-growth-chart";
import { api } from "@/lib/api";
import type { Tree } from "@/lib/types";

export default function InvestorTreePage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({ queryKey: ["tree", id], queryFn: () => api<Tree>(`/trees/${id}`) });
  const insightsQuery = useQuery({
    queryKey: ["tree-insights", id],
    queryFn: () => api<{
      growth_rate_height_cm_month: number | null;
      growth_rate_diameter_cm_month: number | null;
      expected_height_cm_month: number;
      expected_diameter_cm_month: number;
    }>(`/insights/${id}`)
  });
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  if (query.isPending) return <LoadingState label="Loading tree history..." />;
  if (query.error) return <ErrorState error={query.error} />;
  const tree = query.data;
  const records = tree.growth_records ?? [];
  const filteredRecords = records.filter((record) => {
    const recordYear = record.measured_at.slice(0, 4);
    const recordMonth = record.measured_at.slice(5, 7);
    return (!year || recordYear === year) && (!month || recordMonth === month);
  });
  const availableYears = Array.from(new Set(records.map((record) => record.measured_at.slice(0, 4))));
  const chronological = [...records].sort((a, b) => a.measured_at.localeCompare(b.measured_at));
  const before = chronological.flatMap((record) => record.photos ?? []).find((photo) => photo.signed_url);
  const after = [...chronological].reverse().flatMap((record) => record.photos ?? []).find((photo) => photo.signed_url);
  return (
    <div>
      <div className="rounded-2xl border border-stone-200 bg-white p-6">
        <p className="text-sm text-stone-500">{tree.plot?.name ?? "Plantation plot"} · {tree.species}</p>
        <h2 className="mt-1 text-2xl font-bold text-forest">{tree.code}</h2>
        <p className="mt-2 text-sm text-stone-600">Planted {new Date(tree.planting_date).toLocaleDateString()} · Status: {tree.status}</p>
      </div>
      <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-forest">Growth over time</h3>
        <TreeGrowthChart records={records} />
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-stone-50 p-3 text-sm">Height: <strong>{insightsQuery.data?.growth_rate_height_cm_month?.toFixed(2) ?? "—"} cm/month</strong><span className="block text-xs text-stone-500">Expected benchmark {insightsQuery.data?.expected_height_cm_month.toFixed(2) ?? "—"} cm/month</span></div>
          <div className="rounded-lg bg-stone-50 p-3 text-sm">Diameter: <strong>{insightsQuery.data?.growth_rate_diameter_cm_month?.toFixed(2) ?? "—"} cm/month</strong><span className="block text-xs text-stone-500">Expected benchmark {insightsQuery.data?.expected_diameter_cm_month.toFixed(2) ?? "—"} cm/month</span></div>
        </div>
        {insightsQuery.error && <p className="mt-3 text-sm text-red-700" role="alert">{insightsQuery.error.message}</p>}
      </section>
      {before?.signed_url && after?.signed_url && before.id !== after.id && <PhotoComparison before={before} after={after} />}
      <section className="mt-5">
        <h3 className="mb-4 text-lg font-bold text-forest">Field photo timeline</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {records.flatMap((record) => (record.photos ?? []).map((photo) => (
            photo.signed_url ? <figure className="overflow-hidden rounded-xl border border-stone-200 bg-white" key={photo.id}>
              <Image className="h-52 w-full object-cover" src={photo.signed_url} alt={photo.caption ?? `Field photo from ${record.measured_at}`} width={640} height={400} unoptimized />
              <figcaption className="p-3 text-sm text-stone-600">{photo.caption ?? new Date(record.measured_at).toLocaleDateString()}</figcaption>
            </figure> : null
          )))}
        </div>
        {!records.some((record) => record.photos?.length) && <EmptyState>Photos from your tree visits will appear here.</EmptyState>}
      </section>
      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-forest">Update history</h3>
        <div className="mb-4 flex flex-wrap gap-3">
          <label className="text-sm">Year<select className="ml-2 rounded border px-2 py-1" value={year} onChange={(event) => setYear(event.target.value)}><option value="">All years</option>{availableYears.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className="text-sm">Month<select className="ml-2 rounded border px-2 py-1" value={month} onChange={(event) => setMonth(event.target.value)}><option value="">All months</option>{Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0")).map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
        </div>
        {filteredRecords.length ? <div className="overflow-x-auto"><table className="w-full min-w-[500px] text-left text-sm">
          <thead className="text-stone-500"><tr><th className="py-2">Date</th><th>Height</th><th>Diameter</th><th>Health</th><th>Notes</th></tr></thead>
          <tbody className="divide-y divide-stone-100">{filteredRecords.map((record) => <tr key={record.id}><td className="py-3">{new Date(record.measured_at).toLocaleDateString()}</td><td>{record.height_cm} cm</td><td>{record.diameter_cm} cm</td><td>{record.health_status}</td><td>{record.notes ?? "—"}</td></tr>)}</tbody>
        </table></div> : <EmptyState>No growth records yet.</EmptyState>}
      </section>
      <section className="mt-6">
        <h3 className="mb-3 text-lg font-bold text-forest">Suggestions</h3>
        {(tree.suggestions ?? []).length ? <div className="space-y-2">{tree.suggestions?.map((suggestion) => <p className="rounded-lg bg-leaf/10 p-4 text-sm" key={suggestion.code}>{suggestion.investor_message ?? suggestion.message}</p>)}</div> : <p className="text-sm text-stone-500">No current suggestions.</p>}
      </section>
    </div>
  );
}

function PhotoComparison({ before, after }: { before: { signed_url?: string; caption?: string | null }; after: { signed_url?: string; caption?: string | null } }) {
  const [split, setSplit] = useState(50);
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5">
      <h3 className="mb-3 text-lg font-bold text-forest">Before and after</h3>
      <div className="relative h-64 overflow-hidden rounded-xl bg-stone-100">
        <Image className="object-cover" src={before.signed_url!} alt={before.caption ?? "Earlier tree photo"} fill unoptimized />
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
          <Image className="object-cover" src={after.signed_url!} alt={after.caption ?? "Recent tree photo"} fill unoptimized />
        </div>
      </div>
      <label className="mt-3 block text-sm">Compare photos
        <input className="mt-2 w-full" type="range" min="0" max="100" value={split} onChange={(event) => setSplit(Number(event.target.value))} />
      </label>
    </section>
  );
}
