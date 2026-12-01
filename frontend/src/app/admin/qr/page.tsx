"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { EmptyState, ErrorState, LoadingState } from "@/components/async-state";
import { QRCard } from "@/components/qr-card";
import { api } from "@/lib/api";
import type { Paginated, PlotSummary, Tree } from "@/lib/types";

export default function QRManagementPage() {
  const client = useQueryClient();
  const treeQuery = useQuery({ queryKey: ["qr-trees"], queryFn: () => api<Tree[] | Paginated<Tree>>("/trees") });
  const plotQuery = useQuery({ queryKey: ["qr-plots"], queryFn: () => api<PlotSummary[] | Paginated<PlotSummary>>("/plots") });
  const regenerateTree = useMutation({
    mutationFn: (id: string) => api(`/trees/${id}/token`, { method: "POST" }),
    onSuccess: async () => client.invalidateQueries({ queryKey: ["qr-trees"] })
  });
  const regeneratePlot = useMutation({
    mutationFn: (id: string) => api(`/qr/plot/${id}/regenerate`, { method: "POST" }),
    onSuccess: async () => client.invalidateQueries({ queryKey: ["qr-plots"] })
  });
  if (treeQuery.isPending || plotQuery.isPending) return <LoadingState label="Loading QR labels..." />;
  if (treeQuery.error) return <ErrorState error={treeQuery.error} />;
  if (plotQuery.error) return <ErrorState error={plotQuery.error} />;
  const trees = Array.isArray(treeQuery.data) ? treeQuery.data : treeQuery.data.items;
  const plots = Array.isArray(plotQuery.data) ? plotQuery.data : plotQuery.data.items;
  return (
    <section>
      <h2 className="text-2xl font-bold text-forest">QR labels</h2>
      <p className="mt-1 text-sm text-stone-600">Download a QR image or open a print-ready tree label.</p>
      <button className="mt-4 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold" onClick={() => window.print()}>Print label sheet</button>
      <h3 className="mb-3 mt-6 text-lg font-bold text-forest">Plots</h3>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {plots.map((plot) => <QRCard key={plot.id} code={plot.name} token={plot.public_token ?? ""} onRegenerate={() => regeneratePlot.mutate(plot.id)} />)}
      </div>
      <h3 className="mb-3 mt-7 text-lg font-bold text-forest">Trees</h3>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {trees.map((tree) => (
          <QRCard key={tree.id} code={tree.code} token={tree.public_token ?? ""} onRegenerate={() => regenerateTree.mutate(tree.id)} />
        ))}
      </div>
      {(regenerateTree.error || regeneratePlot.error) && <p className="mt-3 text-sm text-red-700" role="alert">{regenerateTree.error?.message ?? regeneratePlot.error?.message}</p>}
      {!trees.length && !plots.length && <div className="mt-5"><EmptyState>Add trees or plots to create QR labels.</EmptyState></div>}
    </section>
  );
}
