import { Suspense } from "react";
import { api } from "@benchmarkwatcher/api-client";
import { BenchmarksWorkspace } from "@/components/benchmarks/benchmarks-workspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [overview, commodities] = await Promise.all([
    api.overview(),
    api.commodities({ range: "1Y" }),
  ]);

  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-[var(--bw-ink-muted)]">Loading benchmarks…</div>}>
      <BenchmarksWorkspace initialOverview={overview} initialCommodities={commodities} />
    </Suspense>
  );
}
