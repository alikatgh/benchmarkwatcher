import type { Metadata } from "next";
import Link from "next/link";
import { Globe } from "lucide-react";
import { api } from "@benchmarkwatcher/api-client";
import { Badge, Button, Card, formatInteger, formatPrice } from "@benchmarkwatcher/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Global references",
  description:
    "Official international exchange references, consumer inflation, national statistics, and administered fuel series.",
};

export default async function GlobalReferencesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const data = await api.references({
    q: sp.q,
    type: sp.type,
    page: sp.page ? Number(sp.page) || 1 : 1,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-2 border-b border-[var(--bw-border)] pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>
            <Globe className="h-3 w-3" /> Official international references
          </Badge>
          <Badge className="bw-num">{formatInteger(data.available)} saved series</Badge>
          <Badge className="bw-num">{formatInteger(data.country_count)} economies</Badge>
        </div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-4xl">
          Global reference series
        </h1>
        <p className="max-w-3xl text-sm text-[var(--bw-ink-muted)]">
          Indicative central-bank exchange references, consumer inflation, and official national statistics.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-1.5">
        <Link href="/references">
          <Button variant={!sp.type ? "primary" : "outline"} size="xs">
            All types
          </Button>
        </Link>
        {Object.entries(data.types).map(([key, label]) => (
          <Link key={key} href={`/references?type=${encodeURIComponent(key)}`}>
            <Button variant={sp.type === key ? "primary" : "outline"} size="xs">
              {label}
            </Button>
          </Link>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 text-[11px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                <th className="px-4 py-2.5">Series</th>
                <th className="px-3 py-2.5">Country / Region</th>
                <th className="px-3 py-2.5">Publisher</th>
                <th className="px-3 py-2.5 text-right">Latest value</th>
                <th className="px-4 py-2.5 text-right whitespace-nowrap">Period</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bw-border)]">
              {data.records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-[var(--bw-ink-muted)]">
                    No saved global reference series available.
                  </td>
                </tr>
              ) : (
                data.records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[var(--bw-surface-muted)]/40">
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/references/${rec.id}`}
                        className="font-medium text-[var(--bw-ink)] hover:text-[var(--bw-accent)] hover:underline"
                      >
                        {rec.name}
                      </Link>
                      <div className="text-[11px] text-[var(--bw-ink-muted)]">{rec.reference_type_label}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[var(--bw-ink)]">{rec.country || "—"}</td>
                    <td className="px-3 py-2.5 text-[var(--bw-ink-muted)]">{rec.source_name}</td>
                    <td className="bw-num px-3 py-2.5 text-right font-semibold text-[var(--bw-ink)] whitespace-nowrap">
                      {formatPrice(rec.latest_value, 4)}{" "}
                      <span className="text-[11px] font-normal text-[var(--bw-ink-muted)]">{rec.unit}</span>
                    </td>
                    <td className="bw-date px-4 py-2.5 text-right font-mono text-[11px] text-[var(--bw-ink-muted)]">
                      {rec.latest_period || rec.latest_date || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
