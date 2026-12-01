import { z } from "zod";
import { impactFallback } from "@/content/marketing";

const publicStatsSchema = z.object({
  trees_monitored: z.number().int().nonnegative(),
  plots: z.number().int().nonnegative(),
  investors: z.number().int().nonnegative(),
  photos_recorded: z.number().int().nonnegative()
}).strict();

export async function getPublicImpactStats() {
  const apiBase = process.env.BACKEND_INTERNAL_URL
    ?? process.env.NEXT_PUBLIC_API_URL
    ?? "http://localhost:8000";

  try {
    const url = new URL("/api/v1/public/stats", apiBase);
    const response = await fetch(url, { next: { revalidate: 300 } });
    if (!response.ok) {
      console.error(`Public stats request failed with HTTP ${response.status}`);
      return { stats: impactFallback, isLive: false };
    }

    const result = publicStatsSchema.safeParse(await response.json());
    if (!result.success) {
      console.error("Public stats response did not match the expected shape", result.error);
      return { stats: impactFallback, isLive: false };
    }
    return { stats: result.data, isLive: true };
  } catch (error) {
    console.error("Public stats are unavailable; using illustrative fallback values", error);
    return { stats: impactFallback, isLive: false };
  }
}
