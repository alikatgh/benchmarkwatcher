import type { Metadata } from "next";
import { api } from "@benchmarkwatcher/api-client";
import { LibraryExplorer } from "@/components/library/library-explorer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Country & agricultural data",
  description:
    "Browse saved World Bank WDI and FAOSTAT historical series across economies with exact decimals, source notes, and CSV export.",
};

export default async function DataLibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; source?: string; dataset?: string; indicator?: string; entity?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const data = await api.librarySeries({
    q: sp.q,
    source: sp.source,
    dataset: sp.dataset,
    indicator: sp.indicator,
    entity: sp.entity,
    page: sp.page ? Number(sp.page) || 1 : 1,
    company: false,
  });

  return (
    <LibraryExplorer
      data={data}
      initialQuery={sp.q || ""}
      initialSource={sp.source || ""}
      initialDataset={sp.dataset || ""}
      basePath="/data"
    />
  );
}
