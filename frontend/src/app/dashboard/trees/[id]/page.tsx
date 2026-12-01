"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import Image from "next/image";
import { EmptyState, ErrorState, LoadingState } from "@/components/async-state";
import { TreeGrowthChart } from "@/components/tree-growth-chart";
import { api } from "@/lib/api";
import type { GrowthRecord, Paginated, Photo, Tree } from "@/lib/types";

export default function InvestorTreePage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const portfolio = queryClient.getQueryData<Tree[] | Paginated<Tree>>(["my-trees"]);
  const cachedTree = (Array.isArray(portfolio) ? portfolio : portfolio?.items)?.find(
    (tree) => tree.id === id
  );
  const query = useQuery({
    queryKey: ["tree", id, "summary"],
    queryFn: () => api<Tree>(`/trees/${id}?include_records=false`),
    initialData: cachedTree,
    initialDataUpdatedAt: cachedTree
      ? queryClient.getQueryState(["my-trees"])?.dataUpdatedAt
      : undefined
  });
  const historyQuery = useQuery({
    queryKey: ["tree-history", id],
    queryFn: () => api<GrowthRecord[]>(`/trees/${id}/history`)
  });
  const photosQuery = useQuery({
    queryKey: ["tree-photos", id],
    queryFn: () => api<Photo[]>(`/trees/${id}/photos`)
  });
  const insightsQuery = useQuery({
    queryKey: ["tree-insights", id],
    queryFn: () => api<{
      growth_rate_height_cm_month: number | null;
      growth_rate_diameter_cm_month: number | null;
      expected_height_cm_month: number;
      expected_diameter_cm_month: number;
      suggestions: Tree["suggestions"];
    }>(`/insights/${id}`)
  });
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  if (query.isPending) return <LoadingState label="Loading tree details..." />;
  if (query.error) return <ErrorState error={query.error} />;
  const tree = query.data;
  const records = historyQuery.data ?? [];
  const photos = photosQuery.data ?? [];
  const photosByRecord = new Map<string, Photo[]>();
  for (const photo of photos) {
    const recordPhotos = photosByRecord.get(photo.record_id) ?? [];
    recordPhotos.push(photo);
    photosByRecord.set(photo.record_id, recordPhotos);
  }
  const recordsWithPhotos = records.map((record) => ({
    ...record,
    photos: photosByRecord.get(record.id) ?? []
  }));
  const filteredRecords = records.filter((record) => {
    const recordYear = record.measured_at.slice(0, 4);
    const recordMonth = record.measured_at.slice(5, 7);
    return (!year || recordYear === year) && (!month || recordMonth === month);
  });
  const availableYears = Array.from(new Set(records.map((record) => record.measured_at.slice(0, 4))));
  const chronological = [...recordsWithPhotos].sort((a, b) => a.measured_at.localeCompare(b.measured_at));
  const before = chronological.flatMap((record) => record.photos).find((photo) => photo.signed_url);
  const after = [...chronological].reverse().flatMap((record) => record.photos).find((photo) => photo.signed_url);
  return (
    <div>
      <div className="rounded-2xl border border-stone-200 bg-white p-6">
        <p className="text-sm text-stone-500">{tree.plot?.name ?? "Plantation plot"} · {tree.species}</p>
        <h2 className="mt-1 text-2xl font-bold text-forest">{tree.code}</h2>
        <p className="mt-2 text-sm text-stone-600">Planted {new Date(tree.planting_date).toLocaleDateString()} · Status: {tree.status}</p>
      </div>
      <section className="mt-5 rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-forest">Growth over time</h3>
        {historyQuery.isPending ? (
          <div className="grid h-72 place-items-center rounded-lg bg-stone-50 text-sm text-stone-500" role="status">
            Loading growth chart in the background…
          </div>
        ) : historyQuery.error ? (
          <p className="grid h-72 place-items-center rounded-lg bg-red-50 p-4 text-sm text-red-800" role="alert">
            Growth history could not be loaded: {historyQuery.error.message}
          </p>
        ) : (
          <TreeGrowthChart records={records} />
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg bg-stone-50 p-3 text-sm">Height: <strong>{insightsQuery.data?.growth_rate_height_cm_month?.toFixed(2) ?? "—"} cm/month</strong><span className="block text-xs text-stone-500">Expected benchmark {insightsQuery.data?.expected_height_cm_month.toFixed(2) ?? "—"} cm/month</span></div>
          <div className="rounded-lg bg-stone-50 p-3 text-sm">Diameter: <strong>{insightsQuery.data?.growth_rate_diameter_cm_month?.toFixed(2) ?? "—"} cm/month</strong><span className="block text-xs text-stone-500">Expected benchmark {insightsQuery.data?.expected_diameter_cm_month.toFixed(2) ?? "—"} cm/month</span></div>
        </div>
        {insightsQuery.error && <p className="mt-3 text-sm text-red-700" role="alert">{insightsQuery.error.message}</p>}
      </section>
      {before?.signed_url && after?.signed_url && before.id !== after.id && <PhotoComparison before={before} after={after} />}
      <section className="mt-5">
        <h3 className="mb-4 text-lg font-bold text-forest">Field photo timeline</h3>
        {photosQuery.isPending ? (
          <p className="rounded-xl border border-stone-200 bg-white p-5 text-sm text-stone-500" role="status">
            Loading field photos in the background…
          </p>
        ) : photosQuery.error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            Field photos could not be loaded: {photosQuery.error.message}
          </p>
        ) : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo) => (
            photo.signed_url ? <figure className="overflow-hidden rounded-xl border border-stone-200 bg-white" key={photo.id}>
              <Image className="h-52 w-full object-cover" src={photo.signed_url} alt={photo.caption ?? "Field photo"} width={640} height={400} unoptimized />
              <figcaption className="p-3 text-sm text-stone-600">{photo.caption ?? (photo.taken_at ? new Date(photo.taken_at).toLocaleDateString() : "Tree update photo")}</figcaption>
            </figure> : null
          ))}
        </div>}
        {!photosQuery.isPending && !photosQuery.error && photos.length === 0 && <EmptyState>Photos from your tree visits will appear here.</EmptyState>}
      </section>
      <section className="mt-6 rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-forest">Update history</h3>
        <div className="mb-4 flex flex-wrap gap-3">
          <label className="text-sm">Year<select className="ml-2 rounded border px-2 py-1" value={year} onChange={(event) => setYear(event.target.value)}><option value="">All years</option>{availableYears.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className="text-sm">Month<select className="ml-2 rounded border px-2 py-1" value={month} onChange={(event) => setMonth(event.target.value)}><option value="">All months</option>{Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0")).map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
        </div>
        {historyQuery.isPending ? <p className="text-sm text-stone-500" role="status">Loading measurement history…</p> : filteredRecords.length ? <div className="overflow-x-auto"><table className="w-full min-w-[500px] text-left text-sm">
          <thead className="text-stone-500"><tr><th className="py-2">Date</th><th>Height</th><th>Diameter</th><th>Health</th><th>Notes</th></tr></thead>
          <tbody className="divide-y divide-stone-100">{filteredRecords.map((record) => <tr key={record.id}><td className="py-3">{new Date(record.measured_at).toLocaleDateString()}</td><td>{record.height_cm} cm</td><td>{record.diameter_cm} cm</td><td>{record.health_status}</td><td>{record.notes ?? "—"}</td></tr>)}</tbody>
        </table></div> : historyQuery.error ? <p className="text-sm text-red-700" role="alert">Measurement history could not be loaded.</p> : <EmptyState>No growth records yet.</EmptyState>}
      </section>
      <section className="mt-6">
        <h3 className="mb-3 text-lg font-bold text-forest">Suggestions</h3>
        {(insightsQuery.data?.suggestions ?? tree.suggestions ?? []).length ? <div className="space-y-2">{(insightsQuery.data?.suggestions ?? tree.suggestions)?.map((suggestion) => <p className="rounded-lg bg-leaf/10 p-4 text-sm" key={suggestion.code}>{suggestion.investor_message ?? suggestion.message}</p>)}</div> : <p className="text-sm text-stone-500">No current suggestions.</p>}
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
