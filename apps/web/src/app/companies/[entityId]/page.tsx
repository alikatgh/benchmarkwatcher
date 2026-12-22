import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { api, ApiError } from "@benchmarkwatcher/api-client";
import { LibraryExplorer } from "@/components/library/library-explorer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ entityId: string }>;
}): Promise<Metadata> {
  const { entityId } = await params;
  try {
    const data = await api.librarySeries({ company: true, entity: entityId });
    return { title: data.entity_name || `Company ${entityId}` };
  } catch {
    return { title: "Company not found" };
  }
}

export default async function CompanyDisclosuresPage({
  params,
  searchParams,
}: {
  params: Promise<{ entityId: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { entityId } = await params;
  const sp = await searchParams;
  let data;
  try {
    data = await api.librarySeries({
      company: true,
      entity: entityId,
      q: sp.q,
      page: sp.page ? Number(sp.page) || 1 : 1,
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <LibraryExplorer
      data={data}
      initialQuery={sp.q || ""}
      basePath={`/companies/${entityId}`}
    />
  );
}
