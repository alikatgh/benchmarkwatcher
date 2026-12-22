import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { api, ApiError } from "@benchmarkwatcher/api-client";
import { CommodityDetailClient } from "@/components/benchmarks/commodity-detail-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const resp = await api.commodityDetail(slug);
    const c = resp.data;
    return {
      title: `${c.name} price history`,
      description: `Historical ${c.name} benchmark observations (${c.currency}/${c.unit}), interactive chart, distribution, source lineage, and CSV export.`,
    };
  } catch {
    return { title: "Benchmark not found" };
  }
}

export default async function CommodityDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let detail;
  try {
    detail = await api.commodityDetail(slug);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  const list = await api.commodities({ range: "1Y" });

  return <CommodityDetailClient commodity={detail.data} allCommodities={list.data} />;
}
