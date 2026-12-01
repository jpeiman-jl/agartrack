"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { EmptyState, ErrorState, LoadingState } from "@/components/async-state";
import { api } from "@/lib/api";

type Setting = { key: string; value: Record<string, number | string | boolean> };

export default function SettingsPage() {
  const [message, setMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["settings"], queryFn: () => api<Setting[]>("/settings") });
  const update = useMutation({
    mutationFn: (setting: Setting) => api<Setting>(`/settings/${setting.key}`, { method: "PUT", body: JSON.stringify({ value: setting.value }) }),
    onSuccess: async () => {
      setMessage("Benchmarks saved.");
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (error: Error) => setMessage(error.message)
  });
  if (query.isPending) return <LoadingState />;
  if (query.error) return <ErrorState error={query.error} />;
  if (!query.data.length) return <EmptyState>No benchmark configuration was returned by the API.</EmptyState>;
  return (
    <section className="max-w-2xl">
      <h2 className="text-2xl font-bold text-forest">Growth benchmarks</h2>
      <p className="mt-1 text-sm text-stone-600">These values power reminders and recommendation suggestions.</p>
      <div className="mt-5 space-y-4">
        {query.data.map((setting) => <form className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5" key={setting.key} onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          const value = Object.fromEntries(
            Object.keys(setting.value).map((key) => [key, Number(formData.get(key))])
          );
          update.mutate({ ...setting, value });
        }}>
          <h3 className="font-semibold capitalize text-forest">{setting.key.replaceAll("_", " ")}</h3>
          {Object.entries(setting.value).map(([key, value]) => (
            <label className="block text-sm font-medium" key={key}>{key.replaceAll("_", " ")}
              <input className="mt-1 block w-full rounded-lg border px-3 py-2" name={key} type="number" min="0" step="any" defaultValue={String(value)} required />
            </label>
          ))}
          {message && <p className="text-sm text-stone-700" role="status">{message}</p>}
          <button className="rounded-lg bg-forest px-4 py-2.5 font-semibold text-white disabled:opacity-50" type="submit" disabled={update.isPending}>Save settings</button>
        </form>)}
      </div>
    </section>
  );
}
