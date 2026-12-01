"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { EmptyState, ErrorState, LoadingState } from "@/components/async-state";
import { TreeGrowthChart } from "@/components/tree-growth-chart";
import { api } from "@/lib/api";
import type { PublicPlot, Tree } from "@/lib/types";

export default function PublicTreePage() {
  const { token } = useParams<{ token: string }>();
  const query = useQuery({ queryKey: ["public-tree", token], queryFn: () => api<Tree | PublicPlot>(`/public/${token}`), retry: false });
  if (query.isPending) return <main className="min-h-screen p-5"><LoadingState label="Loading tree details..." /></main>;
  if (query.error) return <main className="min-h-screen p-5"><ErrorState error={query.error} /></main>;
  const result = query.data;
  if (isPublicPlot(result)) {
    return (
      <main className="mx-auto min-h-screen max-w-2xl px-4 py-6">
        <header className="rounded-3xl bg-forest p-6 text-white">
          <p className="text-sm font-medium text-emerald-100">AgarTrack · Plot record</p>
          <h1 className="mt-2 text-3xl font-bold">{result.name}</h1>
          <p className="mt-2 text-emerald-50">{result.location_name}</p>
        </header>
        <section className="mt-4 grid grid-cols-2 gap-3">
          <Metric label="Area" value={`${result.area_sqm.toLocaleString()} sqm`} />
          <Metric label="Age" value={`${result.age_years.toFixed(1)} years`} />
          <Metric label="Planted" value={new Date(result.planting_date).toLocaleDateString()} />
          <Metric label="Trees" value={String(result.trees.length)} />
        </section>
        <section className="mt-4 rounded-2xl border border-stone-200 bg-white p-4">
          <h2 className="mb-3 font-bold text-forest">Trees in this plot</h2>
          {result.trees.length ? <div className="divide-y divide-stone-100">
            {result.trees.map((tree) => <article className="py-3" key={tree.id}>
              <h3 className="font-semibold text-forest">{tree.code}</h3>
              <p className="mt-1 text-sm text-stone-600">{tree.species} · {tree.status}</p>
              <p className="mt-1 text-sm text-stone-600">{tree.latest_record ? `Latest: ${tree.latest_record.height_cm} cm tall, ${tree.latest_record.diameter_cm} cm diameter · ${tree.latest_record.health_status}` : "No measurements recorded"}</p>
            </article>)}
          </div> : <EmptyState>No trees are included in this plot record.</EmptyState>}
        </section>
        <footer className="py-8 text-center text-xs text-stone-500">Plot information only. Investor identity and financial details are private.</footer>
      </main>
    );
  }
  const tree = result;
  const records = tree.growth_records ?? [];
  const newest = tree.latest_record ?? records.at(-1);
  const ageYears = tree.age_years ?? 0;
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-6">
      <header className="rounded-3xl bg-forest p-6 text-white">
        <p className="text-sm font-medium text-emerald-100">AgarTrack · Tree record</p>
        <h1 className="mt-2 text-3xl font-bold">{tree.code}</h1>
        <p className="mt-2 text-emerald-50">{tree.plot?.name ?? "Agarwood plot"} · {tree.species}</p>
      </header>
      <section className="mt-4 grid grid-cols-2 gap-3">
        <Metric label="Age" value={`${Math.max(0, ageYears).toFixed(1)} years`} />
        <Metric label="Planted" value={new Date(tree.planting_date).toLocaleDateString()} />
        <Metric label="Latest height" value={newest ? `${newest.height_cm} cm` : "Not measured"} />
        <Metric label="Diameter" value={newest ? `${newest.diameter_cm} cm` : "Not measured"} />
        <Metric label="Health" value={newest?.health_status ?? "Not recorded"} />
        <Metric label="Status" value={tree.status} />
      </section>
      <section className="mt-4 rounded-2xl border border-stone-200 bg-white p-4">
        <h2 className="mb-3 font-bold text-forest">Growth history</h2>
        <TreeGrowthChart records={records} />
      </section>
      <section className="mt-4">
        <h2 className="mb-3 font-bold text-forest">Field photos</h2>
        <div className="grid grid-cols-2 gap-3">
          {records.flatMap((record) => (record.photos ?? []).map((photo) => photo.signed_url ? (
            <figure className="overflow-hidden rounded-xl border bg-white" key={photo.id}>
              <Image className="h-40 w-full object-cover" src={photo.signed_url} alt={photo.caption ?? `Tree photo ${record.measured_at}`} width={400} height={300} unoptimized />
              <figcaption className="p-2 text-xs text-stone-600">{photo.caption ?? new Date(record.measured_at).toLocaleDateString()}</figcaption>
            </figure>
          ) : null))}
        </div>
        {!records.some((record) => record.photos?.length) && <EmptyState>No public photos are available yet.</EmptyState>}
      </section>
      <footer className="py-8 text-center text-xs text-stone-500">Tree information only. Investor identity and financial details are private.</footer>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-stone-200 bg-white p-4"><p className="text-xs text-stone-500">{label}</p><p className="mt-1 font-semibold capitalize text-forest">{value}</p></div>;
}

function isPublicPlot(record: Tree | PublicPlot): record is PublicPlot {
  return "type" in record && record.type === "plot";
}
