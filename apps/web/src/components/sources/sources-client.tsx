"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ExternalLink, Filter, Search, ShieldCheck } from "lucide-react";
import type { SourcesCatalogResponse } from "@benchmarkwatcher/api-client";
import { Badge, Card, Input, formatInteger } from "@benchmarkwatcher/ui";

export function SourcesClient({ data }: { data: SourcesCatalogResponse }) {
  const [query, setQuery] = React.useState("");
  const [readiness, setReadiness] = React.useState<string>("all");

  const filteredPublishers = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.publishers.filter((p) => {
      if (readiness !== "all" && p.readiness !== readiness) return false;
      if (!q) return true;
      return `${p.name} ${p.country_or_region} ${p.category} ${p.notes} ${p.access_label}`
        .toLowerCase()
        .includes(q);
    });
  }, [data.publishers, query, readiness]);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="space-y-2 border-b border-[var(--bw-border)] pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Public catalog</Badge>
          <Badge className="bw-num">{data.total_publishers} publishers</Badge>
          <Badge className="bw-num">{data.saved_datasets.length} published datasets</Badge>
        </div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-4xl">
          Source catalog &amp; saved dataset coverage
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--bw-ink-muted)]">
          Every published observation traces to an originating public institution. Catalogued sources
          distinguish active readers from sources held for provenance or reuse review.
        </p>
      </header>

      {/* Visual source lineage diagram (zero external requests, fully accessible) */}
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
          <ShieldCheck className="h-4 w-4 text-[var(--bw-accent)]" />
          <span>Source-to-observation lineage</span>
        </div>
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-4">
          {[
            {
              step: "01",
              title: "Official publishers",
              detail: "EIA, FRED, IMF, World Bank, FAOSTAT, SEC EDGAR, ECB, and national ministries.",
            },
            {
              step: "02",
              title: "Rights & schema gate",
              detail: "Reuse terms verified before publication; held datasets stay excluded from public APIs.",
            },
            {
              step: "03",
              title: "Immutable local archive",
              detail: "Atomic SQLite & JSON commits preserve exact decimals, flags, footnotes, and revisions.",
            },
            {
              step: "04",
              title: "Typed API v2 & exports",
              detail: "Charts, tables, and CSV exports carry units, observation dates, and attribution URLs.",
            },
          ].map((node, idx) => (
            <li
              key={node.step}
              className="relative flex flex-col justify-between rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3.5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-semibold text-[var(--bw-accent)]">
                    STEP {node.step}
                  </span>
                  {idx < 3 && (
                    <ArrowRight className="hidden h-3.5 w-3.5 text-[var(--bw-ink-subtle)] md:block" />
                  )}
                </div>
                <h2 className="mt-1.5 text-sm font-semibold text-[var(--bw-ink)]">{node.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--bw-ink-muted)]">{node.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      {/* Saved dataset coverage — engineered so all 5 columns fit cleanly at 1280px with zero clipping */}
      <section aria-labelledby="saved-coverage-heading" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="saved-coverage-heading" className="font-serif text-xl font-semibold text-[var(--bw-ink)]">
              Saved dataset coverage
            </h2>
            <p className="text-xs text-[var(--bw-ink-muted)]">
              Published SQLite inventory currently searchable across Country data and Companies.
            </p>
          </div>
          <Link href="/data" className="text-xs font-medium text-[var(--bw-accent)] hover:underline">
            Browse full data library →
          </Link>
        </div>

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 text-[11px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                  <th className="px-3.5 py-2.5">Dataset</th>
                  <th className="px-3 py-2.5">Publisher</th>
                  <th className="px-3 py-2.5 text-right">Histories</th>
                  <th className="px-3 py-2.5 text-right">Observations</th>
                  <th className="px-3.5 py-2.5 text-right whitespace-nowrap">Refreshed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bw-border)]">
                {data.saved_datasets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[var(--bw-ink-muted)]">
                      No published SQLite library datasets loaded in this environment.
                    </td>
                  </tr>
                ) : (
                  data.saved_datasets.map((ds) => {
                    const href =
                      ds.source === "sec"
                        ? "/companies"
                        : `/data?source=${encodeURIComponent(ds.source)}&dataset=${encodeURIComponent(ds.dataset)}`;
                    return (
                      <tr
                        key={`${ds.source}-${ds.dataset}`}
                        className="transition-colors hover:bg-[var(--bw-surface-muted)]/40"
                      >
                        <td className="px-3.5 py-2.5 font-medium text-[var(--bw-ink)]">
                          <Link href={href} className="hover:text-[var(--bw-accent)] hover:underline">
                            {ds.name}
                          </Link>
                          <span className="ml-2 font-mono text-[10px] text-[var(--bw-ink-subtle)]">
                            {ds.dataset}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-[var(--bw-ink-muted)]">{ds.publisher}</td>
                        <td className="bw-num px-3 py-2.5 text-right font-medium text-[var(--bw-ink)]">
                          {formatInteger(ds.series_count)}
                        </td>
                        <td className="bw-num px-3 py-2.5 text-right font-medium text-[var(--bw-ink)]">
                          {formatInteger(ds.observation_count)}
                        </td>
                        <td className="bw-date px-3.5 py-2.5 text-right text-[var(--bw-ink-muted)]">
                          {ds.checked_at ? ds.checked_at.slice(0, 10) : "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {/* 33-publisher catalog */}
      <section aria-labelledby="publisher-directory-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="publisher-directory-heading" className="font-serif text-xl font-semibold text-[var(--bw-ink)]">
              Publisher directory
            </h2>
            <p className="text-xs text-[var(--bw-ink-muted)]">
              Official public reference, commodity, and macroeconomic statistical institutions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--bw-ink-subtle)]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter publishers…"
                aria-label="Filter publishers"
                className="h-8 pl-8 text-xs"
              />
            </div>
            <div className="flex items-center gap-1 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface)] p-0.5 text-xs">
              <Filter className="mx-1.5 h-3 w-3 text-[var(--bw-ink-muted)]" />
              {["all", "adapter_ready", "catalogued", "needs_registration"].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setReadiness(key)}
                  className={`rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    readiness === key
                      ? "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                      : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                  }`}
                >
                  {key === "all"
                    ? "All"
                    : key === "adapter_ready"
                    ? "Reader ready"
                    : key === "catalogued"
                    ? "Catalogued"
                    : "Registration"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredPublishers.map((pub) => (
            <Card key={pub.id} className="flex flex-col justify-between gap-3 p-4">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--bw-ink)]">{pub.name}</h3>
                  <Badge className="shrink-0">
                    {pub.readiness === "adapter_ready" && (
                      <CheckCircle2 className="h-3 w-3 text-[var(--bw-delta-up)]" />
                    )}
                    {pub.readiness_label}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--bw-ink-muted)]">
                  {pub.country_or_region && <span>{pub.country_or_region}</span>}
                  {pub.category && <span>· {pub.category}</span>}
                  {pub.series_count > 0 && (
                    <span className="bw-num">· {pub.series_count} configured series</span>
                  )}
                </div>
                {pub.notes && (
                  <p className="text-xs leading-relaxed text-[var(--bw-ink-muted)]">{pub.notes}</p>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-[var(--bw-border)] pt-2.5 text-[11px]">
                <span className="text-[var(--bw-ink-muted)]">{pub.access_label}</span>
                {pub.url && (
                  <a
                    href={pub.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--bw-accent)] hover:underline"
                  >
                    Documentation
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
