"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

const growthSchema = z.object({
  measured_at: z.string().min(1, "Measurement date is required."),
  height_cm: z.coerce.number().positive("Height must be greater than zero."),
  diameter_cm: z.coerce.number().positive("Diameter must be greater than zero."),
  health_status: z.enum(["excellent", "good", "fair", "poor"]),
  inoculation_status: z.enum(["not_inoculated", "inoculated"]),
  inoculation_date: z.string().optional(),
  inoculation_method: z.string().max(200).optional(),
  notes: z.string().max(5000).optional(),
  photos: z.unknown().optional()
}).superRefine((record, context) => {
  if (record.inoculation_status === "inoculated" && !record.inoculation_date) {
    context.addIssue({ code: "custom", path: ["inoculation_date"], message: "Add the inoculation date." });
  }
  if (record.inoculation_status === "not_inoculated" && record.inoculation_date) {
    context.addIssue({ code: "custom", path: ["inoculation_date"], message: "Clear the date when not inoculated." });
  }
});

export type GrowthFormSubmission = Omit<z.output<typeof growthSchema>, "photos"> & { photos: File[] };

export function GrowthForm({
  onSubmit,
  pending
}: {
  onSubmit: (data: GrowthFormSubmission) => void;
  pending: boolean;
}) {
  const form = useForm<z.input<typeof growthSchema>, unknown, z.output<typeof growthSchema>>({
    resolver: zodResolver(growthSchema),
    defaultValues: {
      health_status: "good",
      inoculation_status: "not_inoculated",
      inoculation_date: "",
      inoculation_method: "",
      notes: "",
      photos: undefined
    }
  });
  const error = (name: keyof z.input<typeof growthSchema>) => form.formState.errors[name]?.message;

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={form.handleSubmit((values) => {
      const selectedPhotos = values.photos instanceof FileList ? Array.from(values.photos) : [];
      onSubmit({ ...values, photos: selectedPhotos });
    })}>
      <label className="text-sm">Measurement date<input className="mt-1 block w-full rounded-lg border px-3 py-2" type="date" {...form.register("measured_at")} /></label>
      <label className="text-sm">Height (cm)<input className="mt-1 block w-full rounded-lg border px-3 py-2" type="number" min="0.01" step="0.01" {...form.register("height_cm")} /></label>
      <label className="text-sm">Diameter (cm)<input className="mt-1 block w-full rounded-lg border px-3 py-2" type="number" min="0.01" step="0.01" {...form.register("diameter_cm")} /></label>
      <label className="text-sm">Health<select className="mt-1 block w-full rounded-lg border px-3 py-2" {...form.register("health_status")}><option value="excellent">Excellent</option><option value="good">Good</option><option value="fair">Fair</option><option value="poor">Poor</option></select></label>
      <label className="text-sm">Inoculation status<select className="mt-1 block w-full rounded-lg border px-3 py-2" {...form.register("inoculation_status")}><option value="not_inoculated">Not inoculated</option><option value="inoculated">Inoculated</option></select></label>
      <label className="text-sm">Inoculation date<input className="mt-1 block w-full rounded-lg border px-3 py-2" type="date" {...form.register("inoculation_date")} /></label>
      {error("measured_at") && <p className="text-xs text-red-700 sm:col-span-2">{error("measured_at")}</p>}
      {error("height_cm") && <p className="text-xs text-red-700 sm:col-span-2">{error("height_cm")}</p>}
      {error("diameter_cm") && <p className="text-xs text-red-700 sm:col-span-2">{error("diameter_cm")}</p>}
      {error("inoculation_date") && <p className="text-xs text-red-700 sm:col-span-2">{error("inoculation_date")}</p>}
      <label className="text-sm sm:col-span-2">Inoculation method<input className="mt-1 block w-full rounded-lg border px-3 py-2" maxLength={200} {...form.register("inoculation_method")} /></label>
      <label className="text-sm sm:col-span-2">Notes<textarea className="mt-1 block w-full rounded-lg border px-3 py-2" rows={3} {...form.register("notes")} /></label>
      {error("notes") && <p className="text-xs text-red-700 sm:col-span-2">{error("notes")}</p>}
      <label className="text-sm sm:col-span-2">Photos<input className="mt-1 block w-full rounded-lg border px-3 py-2" type="file" accept="image/jpeg,image/png,image/webp" multiple {...form.register("photos")} /></label>
      <button className="rounded-lg bg-forest px-4 py-2.5 font-semibold text-white disabled:opacity-50 sm:col-span-2" type="submit" disabled={pending}>{pending ? "Saving update..." : "Save growth update"}</button>
    </form>
  );
}
