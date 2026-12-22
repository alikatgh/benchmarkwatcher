"use client";

import * as React from "react";
import { Download } from "lucide-react";
import type { DistributionBin, HistoryPoint, MonthlyAverage } from "@benchmarkwatcher/api-client";
import { Button, Card, formatPrice } from "@benchmarkwatcher/ui";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function VisualExplorer({
  commodityId,
  currency,
  unit,
  distribution,
  monthlySummary,
  history,
}: {
  commodityId: string;
  currency: string;
  unit: string;
  distribution: DistributionBin[];
  monthlySummary: MonthlyAverage[];
  history: HistoryPoint[];
}) {
  const [tab, setTab] = React.useState<"distribution" | "calendar" | "table">("distribution");
  const [page, setPage] = React.useState(1);
  const pageSize = 25;

  const latestFirst = React.useMemo(() => [...history].reverse(), [history]);
  const totalPages = Math.max(1, Math.ceil(latestFirst.length / pageSize));
  const pageRows = latestFirst.slice((page - 1) * pageSize, page * pageSize);

  const maxBinCount = Math.max(1, ...distribution.map((b) => b.count));

  const calendarByYear = React.useMemo(() => {
    const map = new Map<number, Map<number, MonthlyAverage>>();
    let min = Infinity;
    let max = -Infinity;
    for (const row of monthlySummary) {
      if (!map.has(row.year)) map.set(row.year, new Map());
      map.get(row.year)!.set(row.month, row);
      if (row.average < min) min = row.average;
      if (row.average > max) max = row.average;
    }
    return {
      years: Array.from(map.keys()).sort((a, b) => b - a),
      map,
      min: Number.isFinite(min) ? min : 0,
      max: Number.isFinite(max) ? max : 1,
    };
  }, [monthlySummary]);

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--bw-border)] pb-4">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">
            Visual explorer &amp; exact observations
          </h2>
          <p className="text-xs text-[var(--bw-ink-muted)]">
            Inspect value distribution, monthly averages, and the underlying retained observations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-0.5 text-xs">
            {(
              [
                ["distribution", "Value distribution"],
                ["calendar", "Monthly calendar"],
                ["table", "Exact values"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  tab === key
                    ? "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                    : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <a href={`/api/v2/commodities/${encodeURIComponent(commodityId)}/export.csv`}>
            <Button variant="outline" size="xs">
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </a>
        </div>
      </div>

      {tab === "distribution" && (
        <div className="mt-5">
          {distribution.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--bw-ink-muted)]">
              Not enough observations to build a distribution.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid h-52 grid-cols-12 items-end gap-1.5 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-4">
                {distribution.map((bin, idx) => {
                  const pct = Math.max(4, Math.round((bin.count / maxBinCount) * 100));
                  return (
                    <div
                      key={idx}
                      className="group flex h-full flex-col items-center justify-end gap-1"
                      title={`${formatPrice(bin.start, 2)} – ${formatPrice(bin.end, 2)} ${currency}: ${bin.count} observations`}
                    >
                      <span className="bw-num text-[10px] text-[var(--bw-ink-muted)] opacity-0 transition-opacity group-hover:opacity-100">
                        {bin.count}
                      </span>
                      <div
                        className="w-full rounded-t transition-opacity group-hover:opacity-80"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: "var(--bw-chart-line)",
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="bw-num flex items-center justify-between text-[11px] text-[var(--bw-ink-muted)]">
                <span>
                  Low: {formatPrice(distribution[0]?.start, 2)} {currency}
                </span>
                <span>
                  {history.length.toLocaleString()} observations across {distribution.length} equal-width bins
                </span>
                <span>
                  High: {formatPrice(distribution[distribution.length - 1]?.end, 2)} {currency}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "calendar" && (
        <div className="mt-5 overflow-x-auto">
          {calendarByYear.years.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--bw-ink-muted)]">
              Monthly averages are unavailable for this series.
            </p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--bw-border)] text-[11px] text-[var(--bw-ink-muted)]">
                  <th className="py-2 pr-3 text-left font-medium">Year</th>
                  {MONTH_LABELS.map((m) => (
                    <th key={m} className="px-1.5 py-2 text-right font-medium">
                      {m}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bw-border)]">
                {calendarByYear.years.map((year) => {
                  const row = calendarByYear.map.get(year)!;
                  return (
                    <tr key={year}>
                      <td className="bw-num py-2 pr-3 font-mono font-semibold text-[var(--bw-ink)]">
                        {year}
                      </td>
                      {MONTH_LABELS.map((_, idx) => {
                        const cell = row.get(idx + 1);
                        if (!cell) {
                          return (
                            <td key={idx} className="px-1.5 py-2 text-right text-[var(--bw-ink-subtle)]">
                              —
                            </td>
                          );
                        }
                        const span = Math.max(1e-6, calendarByYear.max - calendarByYear.min);
                        const ratio = (cell.average - calendarByYear.min) / span;
                        const alpha = (0.08 + ratio * 0.26).toFixed(2);
                        return (
                          <td
                            key={idx}
                            title={`${year}-${String(idx + 1).padStart(2, "0")}: avg ${formatPrice(cell.average, 2)} (${cell.count} obs)`}
                            className="bw-num px-1.5 py-2 text-right font-medium text-[var(--bw-ink)]"
                            style={{ backgroundColor: `color-mix(in srgb, var(--bw-accent) ${Math.round(Number(alpha) * 100)}%, transparent)` }}
                          >
                            {formatPrice(cell.average, 2)}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "table" && (
        <div className="mt-4 space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--bw-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                  <th className="py-2 pr-4">Observation date</th>
                  <th className="py-2 pr-4 text-right">Value ({currency})</th>
                  <th className="py-2 text-right">Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bw-border)]">
                {pageRows.map((pt) => (
                  <tr key={pt.date} className="hover:bg-[var(--bw-surface-muted)]/40">
                    <td className="bw-date py-2 pr-4 font-mono text-[var(--bw-ink)]">{pt.date}</td>
                    <td className="bw-num py-2 pr-4 text-right font-medium text-[var(--bw-ink)]">
                      {formatPrice(pt.price, 4)}
                    </td>
                    <td className="py-2 text-right text-[var(--bw-ink-muted)]">{unit || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--bw-border)] pt-3 text-xs text-[var(--bw-ink-muted)]">
              <span className="bw-num">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-1.5">
                <Button variant="outline" size="xs" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button variant="outline" size="xs" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
