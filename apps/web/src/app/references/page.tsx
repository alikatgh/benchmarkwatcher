import type { Metadata } from "next";
import Link from "next/link";
import { Globe, Search } from "lucide-react";
import { api } from "@benchmarkwatcher/api-client";
import { Badge, Button, Card, Input, formatInteger, formatPrice } from "@benchmarkwatcher/ui";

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
  const page = sp.page ? Math.max(1, Number(sp.page) || 1) : 1;
  const data = await api.references({
    q: sp.q,
    type: sp.type,
    page,
  });

  function buildHref(overrides: { q?: string; type?: string; page?: number }) {
    const qs = new URLSearchParams();
    const qVal = overrides.q !== undefined ? overrides.q : sp.q;
    const typeVal = overrides.type !== undefined ? overrides.type : sp.type;
    const pageVal = overrides.page !== undefined ? overrides.page : 1;
    if (qVal) qs.set("q", qVal);
    if (typeVal) qs.set("type", typeVal);
    if (pageVal > 1) qs.set("page", String(pageVal));
    const s = qs.toString();
    return s ? `/references?${s}` : "/references";
  }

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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link href={buildHref({ type: "", page: 1 })}>
            <Button variant={!sp.type ? "primary" : "outline"} size="xs">
              All types
            </Button>
          </Link>
          {Object.entries(data.types).map(([key, label]) => (
            <Link key={key} href={buildHref({ type: key, page: 1 })}>
              <Button variant={sp.type === key ? "primary" : "outline"} size="xs">
                {label}
              </Button>
            </Link>
          ))}
        </div>

        <form action="/references" method="get" className="flex items-center gap-1.5">
          {sp.type && <input type="hidden" name="type" value={sp.type} />}
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--bw-ink-subtle)]" />
            <Input
              name="q"
              defaultValue={sp.q || ""}
              placeholder="Search country, series, publisher…"
              aria-label="Search global references"
              className="h-8 pl-8 text-xs"
            />
          </div>
          <Button type="submit" variant="primary" size="xs">
            Search
          </Button>
          {sp.q && (
            <Link href={buildHref({ q: "", page: 1 })}>
              <Button variant="ghost" size="xs">
                Clear
              </Button>
            </Link>
          )}
        </form>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--bw-ink-muted)]">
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
                    No matching global reference series found.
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
                    <td className="bw-date px-4 py-2.5 text-right text-[11px] text-[var(--bw-ink-muted)]">
                      {rec.latest_period || rec.latest_date || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data.pagination.pages > 1 && (
          <div className="flex items-center justify-between border-t border-[var(--bw-border)] px-4 py-3 text-xs text-[var(--bw-ink-muted)]">
            <span className="bw-num">
              Showing {formatInteger(data.pagination.start)}–{formatInteger(data.pagination.end)} of{" "}
              {formatInteger(data.pagination.total)} (Page {data.pagination.page} of {data.pagination.pages})
            </span>
            <div className="flex items-center gap-1.5">
              {data.pagination.page > 1 && (
                <Link href={buildHref({ page: data.pagination.page - 1 })}>
                  <Button variant="outline" size="xs">Previous</Button>
                </Link>
              )}
              {data.pagination.page < data.pagination.pages && (
                <Link href={buildHref({ page: data.pagination.page + 1 })}>
                  <Button variant="outline" size="xs">Next</Button>
                </Link>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
