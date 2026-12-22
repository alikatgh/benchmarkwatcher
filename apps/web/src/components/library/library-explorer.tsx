"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Database, Search } from "lucide-react";
import type { LibrarySeriesListResponse } from "@benchmarkwatcher/api-client";
import {
  Badge,
  Button,
  Card,
  Input,
  cn,
  formatCompactNumber,
  formatInteger,
} from "@benchmarkwatcher/ui";

export function LibraryExplorer({
  data,
  initialQuery = "",
  initialSource = "",
  initialDataset = "",
  basePath,
}: {
  data: LibrarySeriesListResponse;
  initialQuery?: string;
  initialSource?: string;
  initialDataset?: string;
  basePath: "/data" | "/companies" | string;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState(initialQuery);

  function buildUrl(overrides: Record<string, string | number | undefined>) {
    const qs = new URLSearchParams();
    const nextQ = overrides.q !== undefined ? String(overrides.q) : query.trim();
    const nextSource = overrides.source !== undefined ? String(overrides.source) : initialSource;
    const nextDataset = overrides.dataset !== undefined ? String(overrides.dataset) : initialDataset;
    const nextPage = overrides.page !== undefined ? Number(overrides.page) : 1;
    if (nextQ) qs.set("q", nextQ);
    if (nextSource && !data.company) qs.set("source", nextSource);
    if (nextDataset) qs.set("dataset", nextDataset);
    if (nextPage > 1) qs.set("page", String(nextPage));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return `${basePath}${suffix}`;
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    router.push(buildUrl({ q: query.trim(), page: 1 }));
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-2 border-b border-[var(--bw-border)] pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>
            {data.company ? (
              <>
                <Building2 className="h-3 w-3" /> SEC Disclosures
              </>
            ) : (
              <>
                <Database className="h-3 w-3" /> Public Data Library
              </>
            )}
          </Badge>
          <Badge className="bw-num">{formatInteger(data.pagination.total)} {data.grouped ? "companies" : "histories"}</Badge>
        </div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-4xl">
          {data.entity_name
            ? data.entity_name
            : data.company
            ? "Company financial disclosures"
            : "Country & agricultural data library"}
        </h1>
        <p className="max-w-3xl text-sm text-[var(--bw-ink-muted)]">
          {data.company
            ? "Saved SEC EDGAR US-GAAP company histories grouped by CIK. Open any series for exact periods, filing metadata, and CSV export."
            : "Search saved World Bank WDI and FAOSTAT historical series. Missing years stay visible as gaps and reported zeroes are preserved."}
        </p>
      </header>

      {/* Search & dataset filter chips */}
      <Card className="space-y-3 p-4">
        <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--bw-ink-subtle)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                data.company
                  ? "Search companies or concepts (e.g. Example Devices, Revenues)…"
                  : "Search countries, crops, or indicators (e.g. Germany GDP, Brazil Soybeans)…"
              }
              aria-label="Search library"
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="primary" size="md">
            Search
          </Button>
          {(initialQuery || initialDataset || initialSource) && (
            <Link href={basePath}>
              <Button variant="ghost" size="md">
                Clear
              </Button>
            </Link>
          )}
        </form>

        {data.datasets.length > 0 && !data.entity_name && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={buildUrl({ source: "", dataset: "", page: 1 })}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs transition-colors",
                !initialDataset
                  ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] font-medium text-[var(--bw-accent)]"
                  : "border-[var(--bw-border)] text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
              )}
            >
              All datasets
            </Link>
            {data.datasets.map((ds) => {
              const active = initialDataset === ds.dataset && (!initialSource || initialSource === ds.source);
              return (
                <Link
                  key={`${ds.source}-${ds.dataset}`}
                  href={buildUrl({ source: ds.source, dataset: ds.dataset, page: 1 })}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors",
                    active
                      ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] font-medium text-[var(--bw-accent)]"
                      : "border-[var(--bw-border)] text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                  )}
                >
                  <span>{ds.name}</span>
                  <span className="bw-num text-[10px] opacity-75">{formatInteger(ds.series_count)}</span>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      {/* Results table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          {data.grouped ? (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 text-[11px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                  <th className="px-4 py-2.5">Company</th>
                  <th className="px-3 py-2.5">CIK</th>
                  <th className="px-3 py-2.5 text-right">Histories</th>
                  <th className="px-3 py-2.5 text-right">Observations</th>
                  <th className="px-4 py-2.5 text-right whitespace-nowrap">Refreshed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bw-border)]">
                {data.records.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-[var(--bw-ink-muted)]">
                      No matching companies in the saved public library.
                    </td>
                  </tr>
                ) : (
                  data.records.map((rec) => (
                    <tr key={rec.entity_id} className="hover:bg-[var(--bw-surface-muted)]/40">
                      <td className="px-4 py-2.5 font-medium text-[var(--bw-ink)]">
                        <Link
                          href={`/companies/${rec.entity_id}`}
                          className="hover:text-[var(--bw-accent)] hover:underline"
                        >
                          {rec.entity_name}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-[var(--bw-ink-muted)]">
                        {rec.entity_id}
                      </td>
                      <td className="bw-num px-3 py-2.5 text-right">{formatInteger(rec.series_count)}</td>
                      <td className="bw-num px-3 py-2.5 text-right">{formatInteger(rec.observation_count)}</td>
                      <td className="bw-date px-4 py-2.5 text-right font-mono text-[11px] text-[var(--bw-ink-muted)]">
                        {rec.checked_at ? rec.checked_at.slice(0, 10) : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 text-[11px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                  <th className="px-4 py-2.5">Entity</th>
                  <th className="px-3 py-2.5">Indicator</th>
                  <th className="px-3 py-2.5">Dataset</th>
                  <th className="px-3 py-2.5 text-right">Latest value</th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">Period</th>
                  <th className="px-4 py-2.5 text-right">Obs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bw-border)]">
                {data.records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[var(--bw-ink-muted)]">
                      No saved series match your current filters.
                    </td>
                  </tr>
                ) : (
                  data.records.map((rec) => (
                    <tr key={rec.id || `${rec.entity_id}-${rec.indicator_id}`} className="hover:bg-[var(--bw-surface-muted)]/40">
                      <td className="px-4 py-2.5 font-medium text-[var(--bw-ink)]">
                        {rec.entity_name}
                        <span className="ml-1.5 font-mono text-[10px] text-[var(--bw-ink-subtle)]">
                          {rec.entity_id}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        {rec.id ? (
                          <Link
                            href={`/data/${rec.id}`}
                            className="font-medium text-[var(--bw-ink)] hover:text-[var(--bw-accent)] hover:underline"
                          >
                            {rec.indicator_name}
                          </Link>
                        ) : (
                          <span>{rec.indicator_name}</span>
                        )}
                        {rec.unit && (
                          <div className="text-[11px] text-[var(--bw-ink-muted)]">{rec.unit}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge>{rec.dataset_name || rec.dataset}</Badge>
                      </td>
                      <td className="bw-num px-3 py-2.5 text-right font-semibold text-[var(--bw-ink)] whitespace-nowrap">
                        {typeof rec.last_value === "number"
                          ? formatCompactNumber(rec.last_value)
                          : String(rec.last_display_value ?? "—")}
                      </td>
                      <td className="bw-date px-3 py-2.5 text-right font-mono text-[11px] text-[var(--bw-ink-muted)]">
                        {rec.last_period || "—"}
                      </td>
                      <td className="bw-num px-4 py-2.5 text-right text-[var(--bw-ink-muted)]">
                        {formatInteger(rec.observation_count)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {data.pagination.pages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--bw-border)] bg-[var(--bw-surface)] px-4 py-3 text-xs text-[var(--bw-ink-muted)]">
            <span className="bw-num">
              Showing {formatInteger(data.pagination.start)}–{formatInteger(data.pagination.end)} of{" "}
              {formatInteger(data.pagination.total)}
            </span>
            <div className="flex gap-1.5">
              {data.pagination.page > 1 && (
                <Link href={buildUrl({ page: data.pagination.page - 1 })}>
                  <Button variant="outline" size="xs">
                    Previous
                  </Button>
                </Link>
              )}
              {data.pagination.page < data.pagination.pages && (
                <Link href={buildUrl({ page: data.pagination.page + 1 })}>
                  <Button variant="outline" size="xs">
                    Next
                  </Button>
                </Link>
              )}
            </div>
          </div>
        )}
      </Card>

      {data.taxonomy_notices.length > 0 && (
        <div className="space-y-1.5 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-4 text-[11px] leading-relaxed text-[var(--bw-ink-muted)]">
          {data.taxonomy_notices.map((n, i) => (
            <p key={i}>
              {n.notice}{" "}
              {n.url && (
                <a href={n.url} target="_blank" rel="noreferrer" className="text-[var(--bw-accent)] hover:underline">
                  Terms
                </a>
              )}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
