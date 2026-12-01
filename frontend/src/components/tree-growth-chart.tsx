"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { GrowthRecord } from "@/lib/types";

export function TreeGrowthChart({ records }: { records: GrowthRecord[] }) {
  const data = [...records]
    .sort((a, b) => a.measured_at.localeCompare(b.measured_at))
    .map((record) => ({
      date: new Date(record.measured_at).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short"
      }),
      height: record.height_cm,
      diameter: record.diameter_cm
    }));

  if (!data.length) return <p className="text-sm text-stone-500">Growth measurements will appear here.</p>;
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
          <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
          <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
          <Tooltip />
          <Legend />
          <Line yAxisId="left" type="monotone" dataKey="height" name="Height (cm)" stroke="#244b37" strokeWidth={2} />
          <Line yAxisId="right" type="monotone" dataKey="diameter" name="Diameter (cm)" stroke="#b7793e" strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
