import type { Metadata } from "next";
import { api } from "@benchmarkwatcher/api-client";
import { LibraryExplorer } from "@/components/library/library-explorer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Companies",
  description:
    "Browse saved SEC EDGAR company financial disclosures grouped by CIK with exact US-GAAP periods and CSV export.",
};

export default async function CompaniesDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const data = await api.librarySeries({
    q: sp.q,
    page: sp.page ? Number(sp.page) || 1 : 1,
    company: true,
  });

  return <LibraryExplorer data={data} initialQuery={sp.q || ""} basePath="/companies" />;
}
