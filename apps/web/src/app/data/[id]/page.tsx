import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, ExternalLink } from "lucide-react";
import { api, ApiError } from "@benchmarkwatcher/api-client";
import { Badge, Button, Card, formatCompactNumber, formatInteger } from "@benchmarkwatcher/ui";
import { PriceChart } from "@/components/charts/price-chart";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const rec = await api.libraryDetail(id);
    return {
      title: `${rec.entity_name} · ${rec.indicator_name}`,
      description: `Saved historical observations for ${rec.entity_name} (${rec.indicator_name}) from ${rec.publisher}.`,
    };
  } catch {
    return { title: "Series not found" };
  }
}

export default async function LibraryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let rec;
  try {
    rec = await api.libraryDetail(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  const chartHistory = rec.history.map((pt) => ({
    date: pt.date,
    price: pt.value,
    period: pt.period,
  }));
  const latest = rec.history[rec.history.length - 1];
  const metadataEntries = Object.entries(rec.metadata || {}).filter(
    ([, val]) => val !== null && val !== undefined && String(val).trim() !== ""
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--bw-ink-muted)]">
        <div className="flex items-center gap-1.5">
          <Link
            href={rec.entity_type === "company" ? `/companies/${rec.entity_id}` : "/data"}
            className="hover:text-[var(--bw-accent)] hover:underline"
          >
            {rec.entity_type === "company" ? rec.entity_name : "Country data"}
          </Link>
          <span>/</span>
          <span className="font-medium text-[var(--bw-ink)]">{rec.indicator_name}</span>
        </div>
        <a href={`/api/v2/library/series/${encodeURIComponent(rec.id)}/export.csv`}>
          <Button variant="outline" size="xs">
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </Button>
        </a>
      </div>

      <header className="space-y-2 border-b border-[var(--bw-border)] pb-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge>{rec.publisher}</Badge>
          <Badge>{rec.dataset_name}</Badge>
          <Badge className="bw-num">{formatInteger(rec.observation_count)} observations</Badge>
          {rec.revision_count > 0 && (
            <Badge className="bw-num">{rec.revision_count} tracked revisions</Badge>
          )}
        </div>
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-3xl">
          {rec.entity_name} — {rec.indicator_name}
        </h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--bw-ink-muted)]">
          {latest && (
            <span>
              Latest ({latest.period}):{" "}
              <strong className="bw-num text-[var(--bw-ink)]">
                {formatCompactNumber(latest.value)} {rec.unit}
              </strong>
            </span>
          )}
          {rec.checked_at && (
            <span className="bw-date">Refreshed {rec.checked_at.slice(0, 10)}</span>
          )}
          {rec.source_url && (
            <a
              href={rec.source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--bw-accent)] hover:underline"
            >
              Source link <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </header>

      <Card className="p-5">
        <PriceChart
          title={`${rec.entity_name} · ${rec.indicator_name}`}
          unit={rec.unit}
          currency={rec.unit || "Value"}
          history={chartHistory}
          height={340}
          fullCsvUrl={`/api/v2/library/series/${encodeURIComponent(rec.id)}/export.csv`}
        />
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-[var(--bw-border)] px-4 py-3">
          <h2 className="font-serif text-base font-semibold text-[var(--bw-ink)]">
            Exact saved observations
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--bw-ink-muted)]">
                <th className="px-4 py-2">Period</th>
                <th className="px-3 py-2 text-right">Exact source value</th>
                <th className="px-3 py-2">Unit</th>
                <th className="px-3 py-2">Source &amp; notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bw-border)]">
              {[...rec.history].reverse().map((pt) => {
                const metaPairs = Object.entries(pt.metadata || {}).filter(
                  ([, v]) => v !== null && v !== undefined && String(v).trim() !== ""
                );
                return (
                  <tr key={pt.period} className="hover:bg-[var(--bw-surface-muted)]/40">
                    <td className="bw-date px-4 py-2 text-[var(--bw-ink)]">{pt.period}</td>
                    <td className="bw-num px-3 py-2 text-right font-medium text-[var(--bw-ink)]">
                      {String(pt.display_value)}
                    </td>
                    <td className="px-3 py-2 text-[var(--bw-ink-muted)]">{rec.unit || "—"}</td>
                    <td className="px-3 py-2 text-[var(--bw-ink-muted)]">
                      <div className="flex flex-wrap items-center gap-2">
                        {pt.source_url && (
                          <a
                            href={pt.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 font-medium text-[var(--bw-accent)] hover:underline"
                          >
                            {rec.entity_type === "company" ? "Filing" : "Source"}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {[pt.status, pt.footnote].filter(Boolean).length > 0 && (
                          <span>{[pt.status, pt.footnote].filter(Boolean).join(" · ")}</span>
                        )}
                        {metaPairs.length > 0 && (
                          <details className="inline-block">
                            <summary className="cursor-pointer text-[11px] text-[var(--bw-accent)] hover:underline">
                              Source notes ({metaPairs.length})
                            </summary>
                            <dl className="mt-1 space-y-0.5 rounded border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2 font-mono text-[10.5px]">
                              {metaPairs.map(([k, v]) => (
                                <div key={k} className="flex gap-1.5">
                                  <dt className="font-semibold text-[var(--bw-ink)]">{k}:</dt>
                                  <dd className="break-all text-[var(--bw-ink-muted)]">
                                    {typeof v === "object" ? JSON.stringify(v) : String(v)}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </details>
                        )}
                        {!pt.source_url && ![pt.status, pt.footnote].filter(Boolean).length && metaPairs.length === 0 && "—"}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {(rec.attribution || rec.license || metadataEntries.length > 0 || rec.taxonomy_notices.length > 0) && (
        <Card className="space-y-3 p-4 text-xs text-[var(--bw-ink-muted)]">
          {rec.attribution && (
            <p>
              <strong className="text-[var(--bw-ink)]">Attribution:</strong> {rec.attribution}
            </p>
          )}
          {rec.license && (
            <p>
              <strong className="text-[var(--bw-ink)]">License:</strong> {rec.license}
            </p>
          )}
          {metadataEntries.length > 0 && (
            <details>
              <summary className="cursor-pointer font-medium text-[var(--bw-ink)]">
                Series definition &amp; metadata ({metadataEntries.length})
              </summary>
              <dl className="mt-2 grid grid-cols-1 gap-1.5 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3 font-mono text-[11px] sm:grid-cols-2">
                {metadataEntries.map(([k, v]) => (
                  <div key={k}>
                    <dt className="font-semibold text-[var(--bw-ink)]">{k}</dt>
                    <dd className="break-words text-[var(--bw-ink-muted)]">
                      {typeof v === "object" ? JSON.stringify(v) : String(v)}
                    </dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          {rec.taxonomy_notices.length > 0 && (
            <div className="space-y-1 border-t border-[var(--bw-border)] pt-2.5 text-[11px]">
              {rec.taxonomy_notices.map((n, i) => (
                <p key={i}>
                  {n.notice}{" "}
                  {n.url && (
                    <a href={n.url} target="_blank" rel="noreferrer" className="text-[var(--bw-accent)] hover:underline">
                      Reference ↗
                    </a>
                  )}
                </p>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
