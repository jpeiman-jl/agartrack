"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { EmptyState, ErrorState, LoadingState } from "@/components/async-state";
import { TreeGrowthChart } from "@/components/tree-growth-chart";
import { GrowthForm, type GrowthFormSubmission } from "@/components/growth-form";
import { api } from "@/lib/api";
import type { GrowthRecord, Tree } from "@/lib/types";

export default function AdminTreeDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const treeQuery = useQuery({ queryKey: ["tree", id], queryFn: () => api<Tree>(`/trees/${id}`) });
  const createRecord = useMutation({
    mutationFn: async (values: GrowthFormSubmission) => {
      const record = await api<GrowthRecord>("/growth", {
        method: "POST",
        body: JSON.stringify({
          tree_id: id,
          measured_at: values.measured_at,
          height_cm: values.height_cm,
          diameter_cm: values.diameter_cm,
          health_status: values.health_status,
          inoculation_status: values.inoculation_status,
          inoculation_date: values.inoculation_date || null,
          inoculation_method: values.inoculation_method || null,
          notes: values.notes || null
        })
      });
      for (const file of values.photos) {
        const upload = new FormData();
        upload.set("record_id", record.id);
        upload.set("tree_id", id);
        upload.set("file", file);
        await api("/photos", { method: "POST", body: upload });
      }
      return record;
    },
    onSuccess: async () => {
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ["tree", id] });
    },
    onError: (error: Error) => {
      setErrorMessage(error.message);
      void queryClient.invalidateQueries({ queryKey: ["tree", id] });
    }
  });
  const deleteRecord = useMutation({
    mutationFn: (recordId: string) => api<void>(`/growth/${recordId}`, { method: "DELETE" }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["tree", id] }),
    onError: (error: Error) => setErrorMessage(error.message)
  });
  const recordEdit = useMutation({
    mutationFn: ({ recordId, changes }: { recordId: string; changes: Record<string, unknown> }) =>
      api<GrowthRecord>(`/growth/${recordId}`, { method: "PATCH", body: JSON.stringify(changes) }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["tree", id] }),
    onError: (error: Error) => setErrorMessage(error.message)
  });

  if (treeQuery.isPending) return <LoadingState />;
  if (treeQuery.error) return <ErrorState error={treeQuery.error} />;
  const tree = treeQuery.data;
  const records = tree.growth_records ?? [];
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <p className="text-sm text-stone-500">{tree.plot?.name ?? "Plot"} · {tree.species}</p>
        <h2 className="mt-1 text-2xl font-bold text-forest">{tree.code}</h2>
        <p className="mt-2 text-sm">Planted {tree.planting_date} · {tree.status}</p>
      </section>
      {errorMessage && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{errorMessage}</p>}
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-forest">Add growth update</h3>
        <GrowthForm key={tree.growth_records?.length ?? 0} onSubmit={(values) => createRecord.mutate(values)} pending={createRecord.isPending} />
      </section>
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-forest">Growth chart</h3><TreeGrowthChart records={records} />
      </section>
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="mb-3 text-lg font-bold text-forest">Progress suggestions</h3>
        {(tree.suggestions ?? []).length ? <div className="space-y-2">{tree.suggestions?.map((suggestion) => <p className="rounded-lg bg-leaf/10 p-3 text-sm" key={suggestion.code}>{suggestion.message}</p>)}</div> : <p className="text-sm text-stone-500">No current suggestions.</p>}
      </section>
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="mb-4 text-lg font-bold text-forest">Record history</h3>
        {records.length ? <div className="space-y-3">{records.map((record) => <div className="rounded-xl border border-stone-100 p-4" key={record.id}>
          <div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{record.measured_at}</strong><span>{record.height_cm} cm · {record.diameter_cm} cm · {record.health_status}</span></div>
          <p className="mt-2 text-sm text-stone-600">{record.notes ?? "No notes"}</p>
          {record.photos?.length ? <div className="mt-3 flex flex-wrap gap-2">
            {record.photos.map((photo) => <figure className="relative h-24 w-24 overflow-hidden rounded-lg" key={photo.id}>
              {photo.signed_url && <Image className="object-cover" src={photo.signed_url} alt={photo.caption ?? `Field photo ${record.measured_at}`} fill unoptimized />}
              <button className="absolute right-1 top-1 rounded bg-white/90 px-1 text-xs text-red-700" aria-label="Delete photo" onClick={() => {
                if (window.confirm("Delete this photo?")) void api(`/photos/${photo.id}`, { method: "DELETE" }).then(() => queryClient.invalidateQueries({ queryKey: ["tree", id] })).catch((error: Error) => setErrorMessage(error.message));
              }}>×</button>
            </figure>)}
          </div> : null}
          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-semibold text-forest">Edit measurement</summary>
            <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              const status = String(formData.get("inoculation_status"));
              recordEdit.mutate({
                recordId: record.id,
                changes: {
                  measured_at: formData.get("measured_at"),
                  height_cm: Number(formData.get("height_cm")),
                  diameter_cm: Number(formData.get("diameter_cm")),
                  health_status: formData.get("health_status"),
                  inoculation_status: status,
                  inoculation_date: status === "inoculated" ? formData.get("inoculation_date") : null,
                  inoculation_method: formData.get("inoculation_method") || null,
                  notes: formData.get("notes") || null
                }
              });
            }}>
              <label className="text-xs">Date<input className="mt-1 w-full rounded border px-2 py-1" name="measured_at" type="date" defaultValue={record.measured_at} required /></label>
              <label className="text-xs">Height (cm)<input className="mt-1 w-full rounded border px-2 py-1" name="height_cm" type="number" min="0.01" step="0.01" defaultValue={record.height_cm} required /></label>
              <label className="text-xs">Diameter (cm)<input className="mt-1 w-full rounded border px-2 py-1" name="diameter_cm" type="number" min="0.01" step="0.01" defaultValue={record.diameter_cm} required /></label>
              <label className="text-xs">Health<select className="mt-1 w-full rounded border px-2 py-1" name="health_status" defaultValue={record.health_status}><option value="excellent">Excellent</option><option value="good">Good</option><option value="fair">Fair</option><option value="poor">Poor</option></select></label>
              <label className="text-xs">Inoculation<select className="mt-1 w-full rounded border px-2 py-1" name="inoculation_status" defaultValue={record.inoculation_status}><option value="not_inoculated">Not inoculated</option><option value="inoculated">Inoculated</option></select></label>
              <label className="text-xs">Inoculation date<input className="mt-1 w-full rounded border px-2 py-1" name="inoculation_date" type="date" defaultValue={record.inoculation_date ?? ""} /></label>
              <label className="text-xs">Method<input className="mt-1 w-full rounded border px-2 py-1" name="inoculation_method" defaultValue={record.inoculation_method ?? ""} /></label>
              <label className="text-xs">Notes<input className="mt-1 w-full rounded border px-2 py-1" name="notes" defaultValue={record.notes ?? ""} /></label>
              <button className="rounded border px-3 py-1 text-xs sm:col-span-2" type="submit" disabled={recordEdit.isPending}>Save revision</button>
            </form>
          </details>
          <div className="mt-3 flex gap-2">
            <button className="rounded border border-red-200 px-3 py-1 text-xs text-red-800" onClick={() => {
              if (window.confirm("Delete this record? Its prior values will remain in the audit history.")) deleteRecord.mutate(record.id);
            }}>Delete</button>
          </div>
        </div>)}</div> : <EmptyState>No updates have been recorded for this tree.</EmptyState>}
      </section>
    </div>
  );
}
