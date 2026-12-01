"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { EmptyState, ErrorState, LoadingState } from "@/components/async-state";
import { ResourceTable } from "@/components/resource-table";
import { api, downloadApiFile } from "@/lib/api";
import type { Paginated, PlotSummary } from "@/lib/types";

type AdminRow = {
  id: string;
  name?: string;
  full_name?: string;
  email?: string;
  code?: string;
  plot_id?: string;
  location_name?: string;
  investment_amount?: number;
  area_sqm?: number;
  status?: string;
  planting_date?: string;
};

const configs: Record<string, { title: string; endpoint: string }> = {
  investors: { title: "Investors", endpoint: "/investors" },
  plots: { title: "Plots", endpoint: "/plots" },
  trees: { title: "Trees", endpoint: "/trees" }
};

export default function AdminSectionPage() {
  const { section } = useParams<{ section: string }>();
  const config = configs[section];
  if (!config) return <p className="rounded-xl bg-white p-6">This management page was not found.</p>;
  return <AdminResource config={config} section={section} />;
}

function AdminResource({ config, section }: { config: { title: string; endpoint: string }; section: string }) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["admin-resource", section],
    queryFn: () => api<AdminRow[] | Paginated<AdminRow>>(config.endpoint)
  });
  const rows = useMemo(() => {
    if (!query.data) return [];
    return Array.isArray(query.data) ? query.data : query.data.items;
  }, [query.data]);
  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => api<AdminRow>(config.endpoint, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: async () => {
      setFormError(null);
      await queryClient.invalidateQueries({ queryKey: ["admin-resource", section] });
    },
    onError: (error: Error) => setFormError(error.message)
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => api<AdminRow>(`${config.endpoint}/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["admin-resource", section] }),
    onError: (error: Error) => setFormError(error.message)
  });
  const remove = useMutation({
    mutationFn: (id: string) => api<void>(`${config.endpoint}/${id}`, { method: "DELETE" }),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ["admin-resource", section] }),
    onError: (error: Error) => setFormError(error.message)
  });

  const columns = section === "trees"
    ? [
        { key: "code", label: "Tree code", render: (row: AdminRow) => row.code ?? "—" },
        { key: "status", label: "Status", render: (row: AdminRow) => row.status ?? "—" },
        { key: "planted", label: "Planting date", render: (row: AdminRow) => row.planting_date ?? "—" }
      ]
    : section === "plots"
      ? [
          { key: "name", label: "Plot", render: (row: AdminRow) => row.name ?? "—" },
          { key: "location", label: "Location", render: (row: AdminRow) => row.location_name ?? "—" },
          { key: "area", label: "Area (sqm)", render: (row: AdminRow) => row.area_sqm ?? "—" }
        ]
      : [
          { key: "name", label: "Investor", render: (row: AdminRow) => row.full_name ?? row.name ?? "—" },
          { key: "email", label: "Email", render: (row: AdminRow) => row.email ?? "—" },
          { key: "investment", label: "Investment", render: (row: AdminRow) => row.investment_amount == null ? "—" : row.investment_amount.toLocaleString() },
          { key: "status", label: "Status", render: (row: AdminRow) => row.status ?? "—" }
        ];

  if (query.isPending) return <LoadingState />;
  if (query.error) return <ErrorState error={query.error} />;
  return (
    <section>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-2xl font-bold text-forest">{config.title}</h2><p className="mt-1 text-sm text-stone-500">Manage plantation {config.title.toLowerCase()} and assignments.</p></div>
        <p className="text-sm text-stone-500">{rows.length} records</p>
      </div>
      {section === "trees" && <TreeCreateForm onCreate={(body) => create.mutate(body)} pending={create.isPending} />}
      {section === "trees" && <TreeAssignmentForm trees={rows} />}
      {section === "trees" && <TreeStatusForm trees={rows} />}
      {section === "plots" && <PlotCreateForm onCreate={(body) => create.mutate(body)} pending={create.isPending} />}
      {section === "investors" && <InvestorCreateForm onCreate={(body) => create.mutate(body)} pending={create.isPending} />}
      {section === "trees" && <BulkUpdateForm trees={rows} onSubmit={(body) => api("/growth/bulk", { method: "POST", body: JSON.stringify(body) })} />}
      {formError && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{formError}</p>}
      {rows.length ? <>
        <ResourceTable rows={rows} columns={columns} detailHref={section === "trees" ? (row) => `/admin/trees/${row.id}` : undefined} />
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="rounded-lg border px-4 py-2 text-sm" onClick={() => {
            const id = window.prompt(`Enter the exact ID of a ${section.slice(0, -1)} to edit`);
            const row = rows.find((item) => item.id === id);
            if (!row) {
              if (id) setFormError("That ID is not in the current list.");
              return;
            }
            const field = section === "investors" ? "full_name" : section === "plots" ? "name" : "code";
            const value = window.prompt(`New ${field.replace("_", " ")}`, String(row[field as keyof AdminRow] ?? ""));
            if (value !== null) update.mutate({ id: row.id, body: { [field]: value } });
          }} disabled={update.isPending}>Edit record by ID</button>
          <button className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-800 disabled:opacity-50" onClick={() => {
            const id = window.prompt(`Enter the exact ID of a ${section.slice(0, -1)} to delete`);
            if (id && rows.some((row) => row.id === id)) remove.mutate(id);
            else if (id) setFormError("That ID is not in the current list.");
          }} disabled={remove.isPending}>Delete record by ID</button>
          {section === "trees" && <button className="rounded-lg border px-4 py-2 text-sm" onClick={() => void downloadApiFile("/trees/export.csv", "agartrack-trees.csv").catch((error: Error) => setFormError(error.message))}>Export CSV</button>}
        </div>
      </> : <EmptyState>No {config.title.toLowerCase()} have been added yet.</EmptyState>}
    </section>
  );
}

function TreeCreateForm({ onCreate, pending }: { onCreate: (body: Record<string, unknown>) => void; pending: boolean }) {
  const plotsQuery = useQuery({ queryKey: ["plots-for-tree-form"], queryFn: () => api<PlotSummary[] | Paginated<PlotSummary>>("/plots") });
  const investorsQuery = useQuery({ queryKey: ["investors-for-tree-form"], queryFn: () => api<AdminRow[] | Paginated<AdminRow>>("/investors") });
  const plots = plotsQuery.data ? (Array.isArray(plotsQuery.data) ? plotsQuery.data : plotsQuery.data.items) : [];
  const investors = investorsQuery.data ? (Array.isArray(investorsQuery.data) ? investorsQuery.data : investorsQuery.data.items) : [];
  return (
    <form className="mb-6 grid gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      onCreate({
        code: formData.get("code"),
        plot_id: formData.get("plot_id"),
        species: formData.get("species"),
        planting_date: formData.get("planting_date"),
        investor_id: formData.get("investor_id") || null,
        status: "seedling"
      });
    }}>
      <input className="rounded-lg border px-3 py-2" name="code" placeholder="Tree code" required />
      <select className="rounded-lg border px-3 py-2" name="plot_id" required disabled={plotsQuery.isPending || plots.length === 0} defaultValue="">
        <option value="" disabled>{plots.length ? "Select plot" : "Create a plot first"}</option>
        {plots.map((plot) => <option value={plot.id} key={plot.id}>{plot.name}</option>)}
      </select>
      <select className="rounded-lg border px-3 py-2" name="investor_id" defaultValue="">
        <option value="">Unassigned investor</option>
        {investors.map((investor) => <option value={investor.id} key={investor.id}>{investor.full_name ?? investor.name ?? investor.id}</option>)}
      </select>
      <input className="rounded-lg border px-3 py-2" name="species" defaultValue="Aquilaria malaccensis" required />
      <input className="rounded-lg border px-3 py-2" name="planting_date" type="date" required />
      <button className="rounded-lg bg-forest px-4 py-2 font-semibold text-white disabled:opacity-50" type="submit" disabled={pending || plotsQuery.isError || investorsQuery.isError}>Add tree</button>
      {plotsQuery.error && <span className="text-sm text-red-700 sm:col-span-2">Could not load plots: {plotsQuery.error.message}</span>}
      {investorsQuery.error && <span className="text-sm text-red-700 sm:col-span-2">Could not load investors: {investorsQuery.error.message}</span>}
    </form>
  );
}

function TreeAssignmentForm({ trees }: { trees: AdminRow[] }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);
  const [treeId, setTreeId] = useState("");
  const [investorId, setInvestorId] = useState("");
  const investorsQuery = useQuery({ queryKey: ["investors-for-assignment"], queryFn: () => api<AdminRow[] | Paginated<AdminRow>>("/investors") });
  const investors = investorsQuery.data ? (Array.isArray(investorsQuery.data) ? investorsQuery.data : investorsQuery.data.items) : [];
  const mutation = useMutation({
    mutationFn: () => api(`/trees/${treeId}`, { method: "PATCH", body: JSON.stringify({ investor_id: investorId || null }) }),
    onSuccess: async () => {
      setMessage("Tree assignment updated.");
      await queryClient.invalidateQueries({ queryKey: ["admin-resource", "trees"] });
    },
    onError: (error: Error) => setMessage(error.message)
  });
  return (
    <form className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-white p-4" onSubmit={(event) => {
      event.preventDefault();
      mutation.mutate();
    }}>
      <label className="text-sm">Assign tree<select className="ml-2 rounded-lg border px-3 py-2" value={treeId} onChange={(event) => setTreeId(event.target.value)} required><option value="">Select tree</option>{trees.map((tree) => <option value={tree.id} key={tree.id}>{tree.code ?? tree.id}</option>)}</select></label>
      <label className="text-sm">Investor<select className="ml-2 rounded-lg border px-3 py-2" value={investorId} onChange={(event) => setInvestorId(event.target.value)}><option value="">Unassigned</option>{investors.map((investor) => <option value={investor.id} key={investor.id}>{investor.full_name ?? investor.id}</option>)}</select></label>
      <button className="rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" type="submit" disabled={!treeId || mutation.isPending || investorsQuery.isError}>Save assignment</button>
      {message && <span className="text-sm text-stone-600" role="status">{message}</span>}
      {investorsQuery.error && <span className="text-sm text-red-700" role="alert">{investorsQuery.error.message}</span>}
    </form>
  );
}

function TreeStatusForm({ trees }: { trees: AdminRow[] }) {
  const queryClient = useQueryClient();
  const [treeId, setTreeId] = useState("");
  const [status, setStatus] = useState("growing");
  const [message, setMessage] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => api(`/trees/${treeId}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: async () => {
      setMessage("Tree status updated.");
      await queryClient.invalidateQueries({ queryKey: ["admin-resource", "trees"] });
    },
    onError: (error: Error) => setMessage(error.message)
  });
  return (
    <form className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-white p-4" onSubmit={(event) => {
      event.preventDefault();
      mutation.mutate();
    }}>
      <label className="text-sm">Update status for<select className="ml-2 rounded-lg border px-3 py-2" value={treeId} onChange={(event) => setTreeId(event.target.value)} required><option value="">Select tree</option>{trees.map((tree) => <option value={tree.id} key={tree.id}>{tree.code ?? tree.id}</option>)}</select></label>
      <label className="text-sm">Status<select className="ml-2 rounded-lg border px-3 py-2" value={status} onChange={(event) => setStatus(event.target.value)}>{["seedling", "growing", "inoculated", "harvest-ready", "harvested", "dead"].map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
      <button className="rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" type="submit" disabled={!treeId || mutation.isPending}>Save status</button>
      {message && <span className="text-sm text-stone-600" role="status">{message}</span>}
    </form>
  );
}

function PlotCreateForm({ onCreate, pending }: { onCreate: (body: Record<string, unknown>) => void; pending: boolean }) {
  return (
    <form className="mb-6 grid gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      onCreate({
        name: formData.get("name"),
        location_name: formData.get("location_name"),
        area_sqm: Number(formData.get("area_sqm")),
        planting_date: formData.get("planting_date"),
        lat: formData.get("lat") ? Number(formData.get("lat")) : null,
        lng: formData.get("lng") ? Number(formData.get("lng")) : null,
        notes: formData.get("notes")
      });
    }}>
      <input className="rounded-lg border px-3 py-2" name="name" placeholder="Plot name" required />
      <input className="rounded-lg border px-3 py-2" name="location_name" placeholder="Location" required />
      <input className="rounded-lg border px-3 py-2" name="area_sqm" placeholder="Area (sqm)" type="number" min="0.01" step="0.01" required />
      <input className="rounded-lg border px-3 py-2" name="planting_date" type="date" required />
      <input className="rounded-lg border px-3 py-2" name="lat" placeholder="Latitude (optional)" type="number" min="-90" max="90" step="any" />
      <input className="rounded-lg border px-3 py-2" name="lng" placeholder="Longitude (optional)" type="number" min="-180" max="180" step="any" />
      <input className="rounded-lg border px-3 py-2" name="notes" placeholder="Notes (optional)" />
      <button className="rounded-lg bg-forest px-4 py-2 font-semibold text-white disabled:opacity-50" type="submit" disabled={pending}>Add plot</button>
    </form>
  );
}

function InvestorCreateForm({ onCreate, pending }: { onCreate: (body: Record<string, unknown>) => void; pending: boolean }) {
  return (
    <form className="mb-6 grid gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      onCreate({
        email: formData.get("email"),
        password: formData.get("password"),
        full_name: formData.get("full_name"),
        phone: formData.get("phone") || null,
        investment_amount: Number(formData.get("investment_amount")),
        investment_date: formData.get("investment_date"),
        status: formData.get("status"),
        notes: formData.get("notes") || null
      });
      event.currentTarget.reset();
    }}>
      <input className="rounded-lg border px-3 py-2" name="full_name" placeholder="Full name" required />
      <input className="rounded-lg border px-3 py-2" name="email" placeholder="Email" type="email" required />
      <input className="rounded-lg border px-3 py-2" name="password" placeholder="Temporary password (12+ chars)" type="password" minLength={12} required />
      <input className="rounded-lg border px-3 py-2" name="phone" placeholder="Phone (optional)" />
      <input className="rounded-lg border px-3 py-2" name="investment_amount" placeholder="Investment amount" type="number" min="0" step="0.01" required />
      <input className="rounded-lg border px-3 py-2" name="investment_date" type="date" required />
      <select className="rounded-lg border px-3 py-2" name="status"><option value="active">Active</option><option value="pending">Pending</option><option value="inactive">Inactive</option></select>
      <input className="rounded-lg border px-3 py-2" name="notes" placeholder="Notes (optional)" />
      <button className="rounded-lg bg-forest px-4 py-2 font-semibold text-white disabled:opacity-50" type="submit" disabled={pending}>Create investor</button>
    </form>
  );
}

function BulkUpdateForm({ trees, onSubmit }: { trees: AdminRow[]; onSubmit: (body: Record<string, unknown>) => Promise<unknown> }) {
  const plots = Array.from(new Map(trees.filter((tree) => tree.plot_id).map((tree) => [tree.plot_id!, tree.plot_id!])).values());
  const [selectedPlot, setSelectedPlot] = useState("");
  const [selectedTrees, setSelectedTrees] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const availableTrees = trees.filter((tree) => tree.plot_id === selectedPlot);
  return (
    <form className="mb-6 rounded-xl border border-stone-200 bg-white p-4" onSubmit={(event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      setPending(true);
      setMessage(null);
      void onSubmit({
        plot_id: selectedPlot,
        tree_ids: selectedTrees,
        measured_at: formData.get("measured_at"),
        height_cm: Number(formData.get("height_cm")),
        diameter_cm: Number(formData.get("diameter_cm")),
        health_status: formData.get("health_status")
      }).then(() => setMessage("Bulk growth update saved.")).catch((error: Error) => setMessage(error.message)).finally(() => setPending(false));
    }}>
      <h3 className="font-semibold text-forest">Bulk update for a plot</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select className="rounded-lg border px-3 py-2" value={selectedPlot} onChange={(event) => { setSelectedPlot(event.target.value); setSelectedTrees([]); }} required>
          <option value="">Select plot</option>{plots.map((plot) => <option value={plot} key={plot}>{plot}</option>)}
        </select>
        <input className="rounded-lg border px-3 py-2" name="measured_at" type="date" required />
        <input className="rounded-lg border px-3 py-2" name="height_cm" type="number" min="0.01" step="0.01" placeholder="Height (cm)" required />
        <input className="rounded-lg border px-3 py-2" name="diameter_cm" type="number" min="0.01" step="0.01" placeholder="Diameter (cm)" required />
        <select className="rounded-lg border px-3 py-2" name="health_status"><option value="excellent">Excellent health</option><option value="good">Good health</option><option value="fair">Fair health</option><option value="poor">Poor health</option></select>
      </div>
      {availableTrees.length > 0 && <fieldset className="mt-3 flex flex-wrap gap-3 text-sm">
        <legend className="mb-2">Trees to update</legend>
        {availableTrees.map((tree) => <label className="flex items-center gap-2" key={tree.id}><input type="checkbox" checked={selectedTrees.includes(tree.id)} onChange={(event) => setSelectedTrees(event.target.checked ? [...selectedTrees, tree.id] : selectedTrees.filter((id) => id !== tree.id))} />{tree.code}</label>)}
      </fieldset>}
      {message && <p className="mt-3 text-sm" role="status">{message}</p>}
      <button className="mt-3 rounded-lg bg-forest px-4 py-2 font-semibold text-white disabled:opacity-50" type="submit" disabled={pending || !selectedPlot || selectedTrees.length === 0}>{pending ? "Saving..." : "Save bulk update"}</button>
    </form>
  );
}
