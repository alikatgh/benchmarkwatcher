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
              <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 text-[11px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                <th className="px-4 py-2">Period</th>
                <th className="px-3 py-2 text-right">Exact source value</th>
                <th className="px-3 py-2">Unit</th>
                <th className="px-3 py-2">Status / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bw-border)]">
              {[...rec.history].reverse().map((pt) => (
                <tr key={pt.period} className="hover:bg-[var(--bw-surface-muted)]/40">
                  <td className="bw-date px-4 py-2 font-mono text-[var(--bw-ink)]">{pt.period}</td>
                  <td className="bw-num px-3 py-2 text-right font-medium text-[var(--bw-ink)]">
                    {String(pt.display_value)}
                  </td>
                  <td className="px-3 py-2 text-[var(--bw-ink-muted)]">{rec.unit || "—"}</td>
                  <td className="px-3 py-2 text-[var(--bw-ink-muted)]">
                    {[pt.status, pt.footnote].filter(Boolean).join(" · ") || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {(rec.attribution || rec.license) && (
        <Card className="space-y-1 p-4 text-xs text-[var(--bw-ink-muted)]">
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
        </Card>
      )}
    </div>
  );
}
