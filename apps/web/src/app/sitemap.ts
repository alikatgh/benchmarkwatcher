import type { MetadataRoute } from "next";
import { api } from "@benchmarkwatcher/api-client";

export const dynamic = "force-dynamic";

const BASE = "https://benchmarkwatcher.online";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPaths = [
    "/",
    "/data",
    "/companies",
    "/references",
    "/sources",
    "/changelog",
    "/blog",
    "/help",
    "/support",
    "/privacy",
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${BASE}${p}`,
    changeFrequency: p === "/" ? "daily" : "weekly",
  }));

  try {
    const [commodities, articles] = await Promise.all([
      api.commodities({ range: "1Y" }),
      api.blogList(),
    ]);
    for (const c of commodities.data) {
      entries.push({ url: `${BASE}/commodity/${c.id}`, changeFrequency: "daily" });
    }
    for (const a of articles) {
      entries.push({ url: `${BASE}/blog/${a.slug}`, changeFrequency: "monthly" });
    }
  } catch {
    // Graceful degradation if API is offline during static inspection
  }

  return entries;
}
