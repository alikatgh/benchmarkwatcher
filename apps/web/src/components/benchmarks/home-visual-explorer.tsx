"use client";

import * as React from "react";
import { BarChart3, Camera, ChevronDown } from "lucide-react";
import type { CommoditySummary } from "@benchmarkwatcher/api-client";
import { Button, Card, SegmentedControl, formatPercent, formatPrice } from "@benchmarkwatcher/ui";

type CatalogVisual = "ranked" | "heatmap" | "coverage" | "dates";

export function HomeVisualExplorer({
  items,
  range,
  onSelectBenchmark,
}: {
  items: CommoditySummary[];
  range: string;
  onSelectBenchmark: (id: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [view, setView] = React.useState<CatalogVisual>("ranked");
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  const ranked = React.useMemo(() => {
    return items
      .filter((i) => typeof i.change_percent === "number" && Number.isFinite(i.change_percent))
      .sort((a, b) => (b.change_percent ?? 0) - (a.change_percent ?? 0))
      .slice(0, 18);
  }, [items]);

  const categoryCoverage = React.useMemo(() => {
    const map = new Map<string, { total: number; up: number; down: number; flat: number }>();
    for (const item of items) {
      const cat = (item.category || "other").toLowerCase();
      const entry = map.get(cat) || { total: 0, up: 0, down: 0, flat: 0 };
      entry.total += 1;
      if (item.change_percent == null) entry.flat += 1;
      else if (item.change_percent > 0) entry.up += 1;
      else if (item.change_percent < 0) entry.down += 1;
      else entry.flat += 1;
      map.set(cat, entry);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [items]);

  const dateCounts = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      if (!item.date) continue;
      const month = item.date.slice(0, 7);
      map.set(month, (map.get(month) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .slice(-14);
  }, [items]);

  function downloadSvgPng() {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(2, 2);
      ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--bw-surface").trim() || "#ffffff";
      ctx.fillRect(0, 0, img.width, img.height);
      ctx.drawImage(img, 0, 0);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `benchmarkwatcher-${view}-${range.toLowerCase()}.png`;
      a.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  }

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bw-surface-muted)]/50 cursor-pointer"
      >
        <div className="flex items-center gap-2.5">
          <BarChart3 className="h-4 w-4 text-[var(--bw-accent)]" />
          <div>
            <div className="text-sm font-semibold text-[var(--bw-ink)]">Catalog visual explorer</div>
            <div className="text-xs text-[var(--bw-ink-muted)]">
              Ranked {range} moves, diverging change map, category breadth, and latest observation dates
            </div>
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 text-[var(--bw-ink-muted)] transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="bw-content-in space-y-4 border-t border-[var(--bw-border)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentedControl
              ariaLabel="Catalog visual mode"
              value={view}
              onChange={setView}
              options={[
                { value: "ranked", label: "Ranked changes" },
                { value: "heatmap", label: "Change map" },
                { value: "coverage", label: "Category coverage" },
                { value: "dates", label: "Latest dates" },
              ]}
            />
            {view === "ranked" && (
              <Button variant="outline" size="xs" onClick={downloadSvgPng}>
                <Camera className="h-3.5 w-3.5" />
                Download PNG
              </Button>
            )}
          </div>

          {view === "ranked" && (
            <div className="overflow-x-auto rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3">
              {ranked.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--bw-ink-muted)]">No ranked change observations available.</p>
              ) : (
                (() => {
                  const maxAbs = Math.max(1, ...ranked.map((r) => Math.abs(r.change_percent ?? 0)));
                  const rowH = 24;
                  const h = ranked.length * rowH + 20;
                  const w = 720;
                  const labelW = 190;
                  const midX = labelW + (w - labelW - 80) / 2;
                  const halfSpan = (w - labelW - 90) / 2;
                  return (
                    <svg ref={svgRef} viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ minWidth: 520 }}>
                      <line x1={midX} x2={midX} y1={8} y2={h - 8} stroke="var(--bw-border-strong)" strokeWidth="1" />
                      {ranked.map((item, idx) => {
                        const pct = item.change_percent ?? 0;
                        const barLen = (Math.abs(pct) / maxAbs) * halfSpan;
                        const x = pct >= 0 ? midX : midX - barLen;
                        const y = 12 + idx * rowH;
                        const fill = pct >= 0 ? "var(--bw-delta-up)" : "var(--bw-delta-down)";
                        return (
                          <g
                            key={item.id}
                            className="cursor-pointer"
                            onClick={() => onSelectBenchmark(item.id)}
                          >
                            <text
                              x={labelW - 10}
                              y={y + 13}
                              textAnchor="end"
                              className="fill-[var(--bw-ink)] text-[11px] hover:fill-[var(--bw-accent)]"
                            >
                              {item.name.length > 26 ? `${item.name.slice(0, 25)}…` : item.name}
                            </text>
                            <rect x={x} y={y + 2} width={Math.max(2, barLen)} height={15} rx={3} fill={fill} fillOpacity={0.82} />
                            <text
                              x={pct >= 0 ? x + barLen + 6 : x - 6}
                              y={y + 13}
                              textAnchor={pct >= 0 ? "start" : "end"}
                              className="fill-[var(--bw-ink-muted)] font-mono text-[10.5px]"
                            >
                              {formatPercent(pct)}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  );
                })()
              )}
            </div>
          )}

          {view === "heatmap" && (
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 md:grid-cols-6">
              {items.map((item) => {
                const pct = item.change_percent;
                const intensity = pct == null ? 0 : Math.min(0.42, 0.08 + (Math.abs(pct) / 40) * 0.34);
                const bg =
                  pct == null || pct === 0
                    ? "var(--bw-surface-muted)"
                    : pct > 0
                    ? `color-mix(in srgb, var(--bw-delta-up) ${Math.round(intensity * 100)}%, var(--bw-surface-elevated))`
                    : `color-mix(in srgb, var(--bw-delta-down) ${Math.round(intensity * 100)}%, var(--bw-surface-elevated))`;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectBenchmark(item.id)}
                    style={{ backgroundColor: bg }}
                    className="bw-pressable flex flex-col justify-between rounded-lg border border-[var(--bw-border)] p-2.5 text-left hover:border-[var(--bw-border-strong)] cursor-pointer"
                  >
                    <span className="truncate text-[11px] font-medium text-[var(--bw-ink)]">{item.name}</span>
                    <div className="mt-1.5 flex items-baseline justify-between gap-1">
                      <span className="bw-num text-[11px] font-semibold text-[var(--bw-ink)]">
                        {formatPrice(item.price, 2)}
                      </span>
                      <span className="bw-num text-[10px] font-medium text-[var(--bw-ink-muted)]">
                        {pct != null ? formatPercent(pct) : "—"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {view === "coverage" && (
            <div className="space-y-2.5 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-4">
              {categoryCoverage.map(([cat, stats]) => (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium capitalize text-[var(--bw-ink)]">{cat}</span>
                    <span className="bw-num text-[11px] text-[var(--bw-ink-muted)]">
                      {stats.total} series · <span style={{ color: "var(--bw-delta-up)" }}>{stats.up} up</span> /{" "}
                      <span style={{ color: "var(--bw-delta-down)" }}>{stats.down} down</span> / {stats.flat} flat
                    </span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--bw-surface-muted)]">
                    <div style={{ width: `${(stats.up / stats.total) * 100}%`, backgroundColor: "var(--bw-delta-up)" }} />
                    <div style={{ width: `${(stats.flat / stats.total) * 100}%`, backgroundColor: "var(--bw-delta-flat)" }} />
                    <div style={{ width: `${(stats.down / stats.total) * 100}%`, backgroundColor: "var(--bw-delta-down)" }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {view === "dates" && (
            <div className="space-y-2 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-4">
              {(() => {
                const maxC = Math.max(1, ...dateCounts.map(([, c]) => c));
                return (
                  <div className="grid h-44 items-end gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, dateCounts.length)}, minmax(0, 1fr))` }}>
                    {dateCounts.map(([ym, count]) => (
                      <div key={ym} className="flex h-full flex-col items-center justify-end gap-1" title={`${ym}: ${count} series`}>
                        <span className="bw-num text-[10px] text-[var(--bw-ink-muted)]">{count}</span>
                        <div
                          className="w-full rounded-t"
                          style={{ height: `${Math.max(8, (count / maxC) * 100)}%`, backgroundColor: "var(--bw-accent)" }}
                        />
                        <span className="bw-date text-[9.5px] text-[var(--bw-ink-subtle)]">{ym.slice(2)}</span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
