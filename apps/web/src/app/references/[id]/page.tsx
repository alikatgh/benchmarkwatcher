import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { api, ApiError } from "@benchmarkwatcher/api-client";
import { Badge, Card, formatInteger, formatPrice } from "@benchmarkwatcher/ui";
import { PriceChart } from "@/components/charts/price-chart";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const rec = await api.referenceDetail(id);
    return {
      title: rec.name,
      description: `Official historical observations for ${rec.name} from ${rec.source_name}.`,
    };
  } catch {
    return { title: "Reference series not found" };
  }
}

export default async function GlobalReferenceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let rec;
  try {
    rec = await api.referenceDetail(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="text-xs text-[var(--bw-ink-muted)]">
        <Link href="/references" className="hover:text-[var(--bw-accent)] hover:underline">
          ← Global references
        </Link>
      </div>

      <header className="space-y-2 border-b border-[var(--bw-border)] pb-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge>{rec.source_name}</Badge>
          <Badge>{rec.reference_type_label}</Badge>
          <Badge className="bw-num">{formatInteger(rec.observation_count)} observations</Badge>
        </div>
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-3xl">
          {rec.name}
        </h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--bw-ink-muted)]">
          <span>
            Latest ({rec.latest_period || rec.latest_date}):{" "}
            <strong className="bw-num text-[var(--bw-ink)]">
              {formatPrice(rec.latest_value, 4)} {rec.unit}
            </strong>
          </span>
          {rec.source_url && (
            <a
              href={rec.source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--bw-accent)] hover:underline"
            >
              Publisher source <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </header>

      <Card className="p-5">
        <PriceChart
          title={rec.name}
          unit={rec.unit}
          currency={rec.unit || "Value"}
          history={rec.history}
          height={340}
        />
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-[var(--bw-border)] px-4 py-3">
          <h2 className="font-serif text-base font-semibold text-[var(--bw-ink)]">
            Retained observations
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 text-[11px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                <th className="px-4 py-2">Date</th>
                <th className="px-3 py-2">Period</th>
                <th className="px-4 py-2 text-right">Value ({rec.unit})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bw-border)]">
              {[...rec.history].reverse().slice(0, 60).map((pt) => (
                <tr key={pt.date} className="hover:bg-[var(--bw-surface-muted)]/40">
                  <td className="bw-date px-4 py-2 font-mono">{pt.date}</td>
                  <td className="bw-date px-3 py-2 font-mono text-[var(--bw-ink-muted)]">
                    {pt.period || pt.date}
                  </td>
                  <td className="bw-num px-4 py-2 text-right font-medium">{formatPrice(pt.price, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
