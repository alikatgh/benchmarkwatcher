"use client";

import * as React from "react";
import * as d3 from "d3";
import { BarChart2, Camera, Download } from "lucide-react";
import type { DistributionBin, HistoryPoint, MonthlyAverage } from "@benchmarkwatcher/api-client";
import { Button, Card, cn, formatPercent, formatPrice } from "@benchmarkwatcher/ui";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type ExplorerView =
  | "distribution"
  | "cumulative"
  | "box"
  | "change"
  | "seasonality"
  | "calendar"
  | "coverage"
  | "table";

const EXPLORER_GROUPS: Array<{ group: string; items: Array<{ id: ExplorerView; label: string }> }> = [
  {
    group: "Distribution",
    items: [
      { id: "distribution", label: "Histogram" },
      { id: "cumulative", label: "Cumulative (CDF)" },
      { id: "box", label: "Quartiles & box" },
    ],
  },
  {
    group: "Changes & timing",
    items: [
      { id: "change", label: "Period % changes" },
      { id: "seasonality", label: "Monthly averages" },
      { id: "calendar", label: "Year × month heatmap" },
      { id: "coverage", label: "Coverage counts" },
    ],
  },
  {
    group: "Data",
    items: [{ id: "table", label: "Exact values" }],
  },
];

export function VisualExplorer({
  commodityId,
  currency,
  unit,
  distribution,
  monthlySummary,
  history,
  onOpenQuickVisual,
}: {
  commodityId: string;
  currency: string;
  unit: string;
  distribution: DistributionBin[];
  monthlySummary: MonthlyAverage[];
  history: HistoryPoint[];
  onOpenQuickVisual?: () => void;
}) {
  const [tab, setTab] = React.useState<ExplorerView>("distribution");
  const [page, setPage] = React.useState(1);
  const pageSize = 25;
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  const latestFirst = React.useMemo(() => [...history].reverse(), [history]);
  const totalPages = Math.max(1, Math.ceil(latestFirst.length / pageSize));
  const pageRows = latestFirst.slice((page - 1) * pageSize, page * pageSize);

  const sortedPrices = React.useMemo(
    () => history.map((h) => h.price).filter((v) => Number.isFinite(v)).sort((a, b) => a - b),
    [history]
  );

  const quartiles = React.useMemo(() => {
    if (sortedPrices.length < 2) return null;
    const min = sortedPrices[0];
    const max = sortedPrices[sortedPrices.length - 1];
    const q1 = d3.quantileSorted(sortedPrices, 0.25) ?? min;
    const median = d3.quantileSorted(sortedPrices, 0.5) ?? min;
    const q3 = d3.quantileSorted(sortedPrices, 0.75) ?? max;
    const mean = d3.mean(sortedPrices) ?? median;
    return { min, q1, median, q3, max, mean, iqr: q3 - q1 };
  }, [sortedPrices]);

  const cdfPoints = React.useMemo(() => {
    if (sortedPrices.length < 2) return [];
    const step = Math.max(1, Math.floor(sortedPrices.length / 80));
    const pts: Array<{ price: number; pct: number }> = [];
    for (let i = 0; i < sortedPrices.length; i += step) {
      pts.push({ price: sortedPrices[i], pct: ((i + 1) / sortedPrices.length) * 100 });
    }
    const last = sortedPrices[sortedPrices.length - 1];
    if (pts[pts.length - 1]?.price !== last) pts.push({ price: last, pct: 100 });
    return pts;
  }, [sortedPrices]);

  const periodChanges = React.useMemo(() => {
    const recent = history.slice(-60);
    const out: Array<{ date: string; pct: number }> = [];
    for (let i = 1; i < recent.length; i++) {
      const prev = recent[i - 1].price;
      const cur = recent[i].price;
      if (prev && Number.isFinite(prev) && Number.isFinite(cur)) {
        out.push({ date: recent[i].date, pct: ((cur - prev) / prev) * 100 });
      }
    }
    return out;
  }, [history]);

  const seasonality = React.useMemo(() => {
    const buckets: number[][] = Array.from({ length: 12 }, () => []);
    for (const row of monthlySummary) {
      if (row.month >= 1 && row.month <= 12) buckets[row.month - 1].push(row.average);
    }
    return buckets.map((vals, i) => ({
      month: MONTH_LABELS[i],
      avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null,
      years: vals.length,
    }));
  }, [monthlySummary]);

  const calendarByYear = React.useMemo(() => {
    const map = new Map<number, Map<number, MonthlyAverage>>();
    let min = Infinity;
    let max = -Infinity;
    let maxCount = 1;
    for (const row of monthlySummary) {
      if (!map.has(row.year)) map.set(row.year, new Map());
      map.get(row.year)!.set(row.month, row);
      if (row.average < min) min = row.average;
      if (row.average > max) max = row.average;
      if (row.count > maxCount) maxCount = row.count;
    }
    return {
      years: Array.from(map.keys()).sort((a, b) => b - a),
      map,
      min: Number.isFinite(min) ? min : 0,
      max: Number.isFinite(max) ? max : 1,
      maxCount,
    };
  }, [monthlySummary]);

  const maxBinCount = Math.max(1, ...distribution.map((b) => b.count));

  function downloadSvgPng() {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 720 * 2;
      canvas.height = 240 * 2;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(2, 2);
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--bw-surface").trim() || "#ffffff";
      ctx.fillRect(0, 0, 720, 240);
      ctx.drawImage(img, 0, 0, 720, 240);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${commodityId}-${tab}.png`;
      a.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  }

  const isSvgTab = tab === "cumulative" || tab === "box" || tab === "change" || tab === "seasonality";

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--bw-border)] pb-4">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">
            Visual explorer &amp; exact observations
          </h2>
          <p className="text-xs text-[var(--bw-ink-muted)]">
            Inspect distribution, empirical CDF, quartiles, period changes, seasonality, coverage, and retained observations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isSvgTab && (
            <Button variant="outline" size="xs" onClick={downloadSvgPng}>
              <Camera className="h-3.5 w-3.5" />
              PNG
            </Button>
          )}
          {onOpenQuickVisual && (
            <Button variant="outline" size="xs" onClick={onOpenQuickVisual}>
              <BarChart2 className="h-3.5 w-3.5" />
              Graphic builder
            </Button>
          )}
          <a href={`/api/v2/commodities/${encodeURIComponent(commodityId)}/export.csv`}>
            <Button variant="outline" size="xs">
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </a>
        </div>
      </div>

      {/* Grouped mode pills */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--bw-border)] pb-3">
        {EXPLORER_GROUPS.map((grp) => (
          <div key={grp.group} className="flex flex-wrap items-center gap-1">
            <span className="bw-section-hd mr-1">{grp.group}</span>
            {grp.items.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                onClick={() => setTab(item.id)}
                className={cn(
                  "bw-pressable rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer",
                  tab === item.id
                    ? "border-[var(--bw-accent)] bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                    : "border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Histogram */}
      {tab === "distribution" && (
        <div className="bw-content-in mt-5">
          {distribution.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--bw-ink-muted)]">Not enough observations to build a distribution.</p>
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
                        style={{ height: `${pct}%`, backgroundColor: "var(--bw-chart-line)" }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="bw-num flex items-center justify-between text-[11px] text-[var(--bw-ink-muted)]">
                <span>Low: {formatPrice(distribution[0]?.start, 2)} {currency}</span>
                <span>{history.length.toLocaleString()} observations across {distribution.length} bins</span>
                <span>High: {formatPrice(distribution[distribution.length - 1]?.end, 2)} {currency}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empirical CDF */}
      {tab === "cumulative" && (
        <div className="bw-content-in mt-5">
          {cdfPoints.length < 2 ? (
            <p className="py-8 text-center text-xs text-[var(--bw-ink-muted)]">Not enough observations for CDF.</p>
          ) : (
            (() => {
              const W = 720;
              const H = 220;
              const pad = { top: 16, right: 20, bottom: 28, left: 48 };
              const x = d3.scaleLinear().domain([cdfPoints[0].price, cdfPoints[cdfPoints.length - 1].price]).range([pad.left, W - pad.right]);
              const y = d3.scaleLinear().domain([0, 100]).range([H - pad.bottom, pad.top]);
              const path = d3.line<{ price: number; pct: number }>().x((d) => x(d.price)).y((d) => y(d.pct))(cdfPoints) || "";
              const area = d3.area<{ price: number; pct: number }>().x((d) => x(d.price)).y0(H - pad.bottom).y1((d) => y(d.pct))(cdfPoints) || "";
              return (
                <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3">
                  <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full">
                    {[0, 25, 50, 75, 100].map((t) => (
                      <g key={t}>
                        <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="var(--bw-chart-grid)" />
                        <text x={pad.left - 6} y={y(t) + 3} textAnchor="end" className="fill-[var(--bw-ink-subtle)] font-mono text-[10px]">
                          {t}%
                        </text>
                      </g>
                    ))}
                    <path d={area} fill="var(--bw-chart-area-top)" fillOpacity={0.35} />
                    <path d={path} fill="none" stroke="var(--bw-chart-line)" strokeWidth="2.2" />
                    {x.ticks(5).map((t) => (
                      <text key={t} x={x(t)} y={H - 6} textAnchor="middle" className="fill-[var(--bw-ink-subtle)] font-mono text-[10px]">
                        {formatPrice(t, 1)}
                      </text>
                    ))}
                  </svg>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* Quartiles & Box Plot */}
      {tab === "box" && (
        <div className="bw-content-in mt-5 space-y-3">
          {!quartiles ? (
            <p className="py-8 text-center text-xs text-[var(--bw-ink-muted)]">Not enough observations for quartiles.</p>
          ) : (
            (() => {
              const W = 720;
              const H = 140;
              const pad = { left: 40, right: 40 };
              const x = d3.scaleLinear().domain([quartiles.min, quartiles.max === quartiles.min ? quartiles.min + 1 : quartiles.max]).range([pad.left, W - pad.right]);
              const cy = 64;
              return (
                <>
                  <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3">
                    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full">
                      <line x1={x(quartiles.min)} x2={x(quartiles.max)} y1={cy} y2={cy} stroke="var(--bw-ink-muted)" strokeWidth="2" />
                      <line x1={x(quartiles.min)} x2={x(quartiles.min)} y1={cy - 18} y2={cy + 18} stroke="var(--bw-ink-muted)" strokeWidth="2" />
                      <line x1={x(quartiles.max)} x2={x(quartiles.max)} y1={cy - 18} y2={cy + 18} stroke="var(--bw-ink-muted)" strokeWidth="2" />
                      <rect
                        x={x(quartiles.q1)}
                        y={cy - 22}
                        width={Math.max(4, x(quartiles.q3) - x(quartiles.q1))}
                        height={44}
                        rx={4}
                        fill="var(--bw-accent-soft)"
                        stroke="var(--bw-chart-line)"
                        strokeWidth="2"
                      />
                      <line x1={x(quartiles.median)} x2={x(quartiles.median)} y1={cy - 22} y2={cy + 22} stroke="var(--bw-chart-line)" strokeWidth="3" />
                      <circle cx={x(quartiles.mean)} cy={cy} r={4.5} fill="var(--bw-delta-up)" />
                      {[
                        { label: "Min", v: quartiles.min },
                        { label: "Q1", v: quartiles.q1 },
                        { label: "Median", v: quartiles.median },
                        { label: "Q3", v: quartiles.q3 },
                        { label: "Max", v: quartiles.max },
                      ].map((m) => (
                        <text key={m.label} x={x(m.v)} y={cy + 44} textAnchor="middle" className="fill-[var(--bw-ink-muted)] font-mono text-[10px]">
                          {m.label}
                        </text>
                      ))}
                    </svg>
                  </div>
                  <dl className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
                    {[
                      ["Min", quartiles.min],
                      ["Q1 (25%)", quartiles.q1],
                      ["Median", quartiles.median],
                      ["Mean", quartiles.mean],
                      ["Q3 (75%)", quartiles.q3],
                      ["Max", quartiles.max],
                    ].map(([lbl, val]) => (
                      <div key={lbl as string} className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2">
                        <dt className="bw-section-hd">{lbl as string}</dt>
                        <dd className="bw-num mt-0.5 font-semibold text-[var(--bw-ink)]">{formatPrice(val as number, 2)}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              );
            })()
          )}
        </div>
      )}

      {/* Period-over-period % changes */}
      {tab === "change" && (
        <div className="bw-content-in mt-5">
          {periodChanges.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--bw-ink-muted)]">Not enough sequential observations.</p>
          ) : (
            (() => {
              const W = 720;
              const H = 220;
              const pad = { top: 14, right: 14, bottom: 26, left: 48 };
              const maxAbs = Math.max(0.5, ...periodChanges.map((p) => Math.abs(p.pct)));
              const y = d3.scaleLinear().domain([-maxAbs, maxAbs]).range([H - pad.bottom, pad.top]);
              const bw = Math.max(3, (W - pad.left - pad.right) / periodChanges.length - 1.5);
              return (
                <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3">
                  <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full">
                    <line x1={pad.left} x2={W - pad.right} y1={y(0)} y2={y(0)} stroke="var(--bw-border-strong)" />
                    {[-maxAbs, 0, maxAbs].map((t) => (
                      <text key={t} x={pad.left - 6} y={y(t) + 3} textAnchor="end" className="fill-[var(--bw-ink-subtle)] font-mono text-[10px]">
                        {formatPercent(t)}
                      </text>
                    ))}
                    {periodChanges.map((p, idx) => {
                      const x = pad.left + idx * ((W - pad.left - pad.right) / periodChanges.length);
                      const y0 = y(0);
                      const y1 = y(p.pct);
                      return (
                        <rect
                          key={p.date}
                          x={x}
                          y={Math.min(y0, y1)}
                          width={bw}
                          height={Math.max(1.5, Math.abs(y1 - y0))}
                          rx={1}
                          fill={p.pct >= 0 ? "var(--bw-delta-up)" : "var(--bw-delta-down)"}
                          fillOpacity={0.82}
                        >
                          <title>{`${p.date}: ${formatPercent(p.pct)}`}</title>
                        </rect>
                      );
                    })}
                    <text x={pad.left} y={H - 6} className="fill-[var(--bw-ink-subtle)] font-mono text-[10px]">{periodChanges[0]?.date}</text>
                    <text x={W - pad.right} y={H - 6} textAnchor="end" className="fill-[var(--bw-ink-subtle)] font-mono text-[10px]">{periodChanges[periodChanges.length - 1]?.date}</text>
                  </svg>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* Calendar-month Seasonality Averages */}
      {tab === "seasonality" && (
        <div className="bw-content-in mt-5">
          {seasonality.every((s) => s.avg === null) ? (
            <p className="py-8 text-center text-xs text-[var(--bw-ink-muted)]">Monthly seasonality unavailable.</p>
          ) : (
            (() => {
              const vals = seasonality.map((s) => s.avg ?? 0).filter((v) => v > 0);
              const min = Math.min(...vals) * 0.92;
              const max = Math.max(...vals) * 1.04;
              const W = 720;
              const H = 220;
              const pad = { top: 18, right: 16, bottom: 28, left: 54 };
              const y = d3.scaleLinear().domain([min, max === min ? min + 1 : max]).range([H - pad.bottom, pad.top]);
              const colW = (W - pad.left - pad.right) / 12;
              return (
                <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3">
                  <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="w-full">
                    {y.ticks(4).map((t) => (
                      <g key={t}>
                        <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} stroke="var(--bw-chart-grid)" />
                        <text x={pad.left - 6} y={y(t) + 3} textAnchor="end" className="fill-[var(--bw-ink-subtle)] font-mono text-[10px]">
                          {formatPrice(t, 1)}
                        </text>
                      </g>
                    ))}
                    {seasonality.map((s, idx) => {
                      const cx = pad.left + idx * colW + colW * 0.18;
                      const bw = colW * 0.64;
                      const py = s.avg !== null ? y(s.avg) : H - pad.bottom;
                      return (
                        <g key={s.month}>
                          {s.avg !== null && (
                            <rect
                              x={cx}
                              y={py}
                              width={bw}
                              height={Math.max(2, H - pad.bottom - py)}
                              rx={3}
                              fill="var(--bw-chart-line)"
                              fillOpacity={0.82}
                            >
                              <title>{`${s.month}: avg ${formatPrice(s.avg, 2)} ${currency} (${s.years} yr)`}</title>
                            </rect>
                          )}
                          <text x={cx + bw / 2} y={H - 8} textAnchor="middle" className="fill-[var(--bw-ink-muted)] font-mono text-[10px]">
                            {s.month}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* Year x Month Calendar & Coverage Heatmap */}
      {(tab === "calendar" || tab === "coverage") && (
        <div className="bw-content-in mt-5 overflow-x-auto">
          {calendarByYear.years.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--bw-ink-muted)]">Monthly data is unavailable for this series.</p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--bw-border)] font-mono text-[10.5px] text-[var(--bw-ink-muted)]">
                  <th className="py-2 pr-3 text-left font-medium">Year</th>
                  {MONTH_LABELS.map((m) => (
                    <th key={m} className="px-1.5 py-2 text-right font-medium">{m}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bw-border)]">
                {calendarByYear.years.map((year) => {
                  const row = calendarByYear.map.get(year)!;
                  return (
                    <tr key={year}>
                      <td className="bw-num py-2 pr-3 font-semibold text-[var(--bw-ink)]">{year}</td>
                      {MONTH_LABELS.map((_, idx) => {
                        const cell = row.get(idx + 1);
                        if (!cell) {
                          return <td key={idx} className="px-1.5 py-2 text-right text-[var(--bw-ink-subtle)]">—</td>;
                        }
                        const ratio =
                          tab === "coverage"
                            ? cell.count / calendarByYear.maxCount
                            : (cell.average - calendarByYear.min) / Math.max(1e-6, calendarByYear.max - calendarByYear.min);
                        const alpha = Math.round((0.08 + ratio * 0.28) * 100);
                        return (
                          <td
                            key={idx}
                            title={`${year}-${String(idx + 1).padStart(2, "0")}: avg ${formatPrice(cell.average, 2)} (${cell.count} obs)`}
                            className="bw-num px-1.5 py-2 text-right font-medium text-[var(--bw-ink)]"
                            style={{ backgroundColor: `color-mix(in srgb, var(--bw-accent) ${alpha}%, transparent)` }}
                          >
                            {tab === "coverage" ? cell.count : formatPrice(cell.average, 2)}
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

      {/* Exact values table */}
      {tab === "table" && (
        <div className="bw-content-in mt-4 space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--bw-border)] font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                  <th className="py-2 pr-4">Observation date</th>
                  <th className="py-2 pr-4 text-right">Value ({currency})</th>
                  <th className="py-2 text-right">Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bw-border)]">
                {pageRows.map((pt) => (
                  <tr key={pt.date} className="hover:bg-[var(--bw-surface-muted)]/40">
                    <td className="bw-date py-2 pr-4 text-[var(--bw-ink)]">{pt.date}</td>
                    <td className="bw-num py-2 pr-4 text-right font-medium text-[var(--bw-ink)]">{formatPrice(pt.price, 4)}</td>
                    <td className="py-2 text-right text-[var(--bw-ink-muted)]">{unit || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--bw-border)] pt-3 text-xs text-[var(--bw-ink-muted)]">
              <span className="bw-num">Page {page} of {totalPages}</span>
              <div className="flex gap-1.5">
                <Button variant="outline" size="xs" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button variant="outline" size="xs" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
