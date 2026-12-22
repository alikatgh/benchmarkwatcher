import type { Metadata } from "next";
import { api } from "@benchmarkwatcher/api-client";
import { SourcesClient } from "@/components/sources/sources-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Public source directory",
  description:
    "Inspect official public data publishers, saved dataset coverage, reuse terms, and refresh dates across BenchmarkWatcher.",
};

export default async function SourcesPage() {
  const data = await api.sources();
  return <SourcesClient data={data} />;
}
