"use client";

import * as React from "react";
import Link from "next/link";
import * as d3 from "d3";
import { useQueries } from "@tanstack/react-query";
import {
  BarChart2,
  BookmarkPlus,
  ChevronDown,
  ExternalLink,
  GripVertical,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { api, type CommodityDetail, type HistoryPoint } from "@benchmarkwatcher/api-client";
import {
  Badge,
  Button,
  DeltaBadge,
  SegmentedControl,
  cn,
  formatPercent,
  formatPrice,
  formatSignedDelta,
  usePreferences,
} from "@benchmarkwatcher/ui";

export type DrawerRange = "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "ALL" | "CUSTOM";
export type DrawerChartType = "area" | "line" | "step" | "dots" | "bars";
export type CompareMode = "percent" | "index" | "value";

const COMPARE_PALETTE = [
  { color: "#0f5499", dash: undefined },
  { color: "#990f3d", dash: "6 3" },
  { color: "#d97706", dash: "2 3" },
  { color: "#0d7680", dash: "8 3 2 3" },
];

const DRAWER_RANGES: DrawerRange[] = ["1M", "3M", "6M", "YTD", "1Y", "5Y", "ALL", "CUSTOM"];

function filterHistory(
  history: HistoryPoint[],
  range: DrawerRange,
  customStart: string,
  customEnd: string
): HistoryPoint[] {
  if (!history.length) return [];
  if (range === "ALL") return history;
  if (range === "CUSTOM") {
    const filtered = history.filter(
      (p) => (!customStart || p.date >= customStart) && (!customEnd || p.date <= customEnd)
    );
    return filtered.length ? filtered : history.slice(-1);
  }
  const latest = new Date(history[history.length - 1].date + "T00:00:00Z");
  if (Number.isNaN(latest.getTime())) return history;
  let cutoffStr = "";
  if (range === "YTD") {
    cutoffStr = `${latest.getUTCFullYear()}-01-01`;
  } else {
    const daysMap: Record<Exclude<DrawerRange, "ALL" | "CUSTOM" | "YTD">, number> = {
      "1M": 30,
      "3M": 90,
      "6M": 180,
      "1Y": 365,
      "5Y": 1826,
    };
    cutoffStr = new Date(latest.getTime() - daysMap[range] * 86400_000).toISOString().slice(0, 10);
  }
  const filtered = history.filter((p) => p.date >= cutoffStr);
  return filtered.length ? filtered : history.slice(-1);
}

export function BenchmarkDetailDrawer({
  benchmarkIds,
  onClose,
  onOpenQuickVisual,
}: {
  benchmarkIds: string[];
  onClose: () => void;
  onOpenQuickVisual?: (items: CommodityDetail[]) => void;
}) {
  const isOpen = benchmarkIds.length > 0;
  const isCompare = benchmarkIds.length > 1;
  const { isWatched, toggleWatchlist, watchMany, addBenchmarksToResearch } = usePreferences();

  const [drawerWidth, setDrawerWidth] = React.useState<number>(isCompare ? 720 : 560);
  const [range, setRange] = React.useState<DrawerRange>("1Y");
  const [customStart, setCustomStart] = React.useState("");
  const [customEnd, setCustomEnd] = React.useState("");
  const [chartType, setChartType] = React.useState<DrawerChartType>("area");
  const [showDots, setShowDots] = React.useState(false);
  const [compareMode, setCompareMode] = React.useState<CompareMode>("percent");
  const [scrubIdx, setScrubIdx] = React.useState<number | null>(null);
  const [visibleRows, setVisibleRows] = React.useState(25);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [isResizing, setIsResizing] = React.useState(false);

  const svgRef = React.useRef<SVGSVGElement | null>(null);

  // Restore persisted chart prefs & widths
  React.useEffect(() => {
    try {
      const savedChart = localStorage.getItem("bw.detail.chart.v1");
      if (savedChart) {
        const parsed = JSON.parse(savedChart);
        if (parsed.chartType) setChartType(parsed.chartType);
        if (typeof parsed.showDots === "boolean") setShowDots(parsed.showDots);
      }
      const savedWidths = localStorage.getItem("bw.detail.widths.v1");
      if (savedWidths) {
        const parsed = JSON.parse(savedWidths);
        const w = isCompare ? parsed.compare : parsed.single;
        if (typeof w === "number" && w >= 360 && w <= 1120) setDrawerWidth(w);
      } else {
        setDrawerWidth(isCompare ? 720 : 560);
      }
    } catch {}
  }, [isCompare]);

  React.useEffect(() => {
    setScrubIdx(null);
    setVisibleRows(25);
  }, [benchmarkIds.join(","), range]);

  // Escape closes drawer
  React.useEffect(() => {
    if (!isOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const queries = useQueries({
    queries: benchmarkIds.slice(0, 4).map((id) => ({
      queryKey: ["commodity-detail", id],
      queryFn: () => api.commodityDetail(id).then((r) => r.data),
      staleTime: 60_000,
    })),
  });

  const loaded: CommodityDetail[] = queries
    .map((q) => q.data)
    .filter((d): d is CommodityDetail => Boolean(d));
  const isLoading = queries.some((q) => q.isLoading);
  const primary = loaded[0] ?? null;

  const canCompareRawValue = React.useMemo(() => {
    if (loaded.length < 2) return true;
    const first = loaded[0];
    return loaded.every((d) => d.currency === first.currency && (d.unit || "") === (first.unit || ""));
  }, [loaded]);

  React.useEffect(() => {
    if (isCompare && compareMode === "value" && !canCompareRawValue) {
      setCompareMode("percent");
    }
  }, [isCompare, compareMode, canCompareRawValue]);

  function persistWidth(next: number) {
    const clamped = Math.max(360, Math.min(1080, next));
    setDrawerWidth(clamped);
    try {
      const prev = JSON.parse(localStorage.getItem("bw.detail.widths.v1") || "{}");
      prev[isCompare ? "compare" : "single"] = clamped;
      localStorage.setItem("bw.detail.widths.v1", JSON.stringify(prev));
    } catch {}
  }

  function persistChartPrefs(nextType: DrawerChartType, nextDots: boolean) {
    setChartType(nextType);
    setShowDots(nextDots);
    try {
      localStorage.setItem("bw.detail.chart.v1", JSON.stringify({ chartType: nextType, showDots: nextDots }));
    } catch {}
  }

  function flashNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  }

  function startPointerResize(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsResizing(true);
    const startX = e.clientX;
    const startW = drawerWidth;
    function onMove(ev: PointerEvent) {
      persistWidth(startW + (startX - ev.clientX));
    }
    function onUp() {
      setIsResizing(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function handleResizeKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 64 : 24;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      persistWidth(drawerWidth + step);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      persistWidth(drawerWidth - step);
    } else if (e.key === "Home") {
      e.preventDefault();
      persistWidth(380);
    } else if (e.key === "End") {
      e.preventDefault();
      persistWidth(1040);
    }
  }

  // Compute filtered series for chart
  const chartSeries = React.useMemo(() => {
    return loaded.map((item, idx) => {
      const pts = filterHistory(item.history, range, customStart, customEnd);
      const base = pts[0]?.price ?? 1;
      const transformed = pts.map((p) => {
        let value = p.price;
        if (isCompare) {
          if (compareMode === "percent") value = base !== 0 ? ((p.price - base) / base) * 100 : 0;
          else if (compareMode === "index") value = base !== 0 ? (p.price / base) * 100 : 100;
        }
        return { date: p.date, raw: p.price, value };
      });
      return {
        item,
        color: isCompare ? COMPARE_PALETTE[idx % COMPARE_PALETTE.length].color : "var(--bw-chart-line)",
        dash: isCompare ? COMPARE_PALETTE[idx % COMPARE_PALETTE.length].dash : undefined,
        points: transformed,
      };
    });
  }, [loaded, range, customStart, customEnd, isCompare, compareMode]);

  const primaryPoints = chartSeries[0]?.points ?? [];
  const activeIdx = scrubIdx !== null ? Math.min(scrubIdx, Math.max(0, primaryPoints.length - 1)) : primaryPoints.length - 1;
  const activePt = primaryPoints[activeIdx] ?? null;
  const firstPt = primaryPoints[0] ?? null;
  const rangeDelta =
    activePt && firstPt && firstPt.raw !== 0
      ? {
          abs: activePt.raw - firstPt.raw,
          pct: ((activePt.raw - firstPt.raw) / firstPt.raw) * 100,
        }
      : null;

  // Compute SVG geometry
  const svgW = 540;
  const svgH = 220;
  const pad = { top: 14, right: 12, bottom: 26, left: 52 };

  const geometry = React.useMemo(() => {
    const allPts = chartSeries.flatMap((s) => s.points);
    if (allPts.length < 2) return null;
    const dates = allPts.map((p) => new Date(p.date + "T00:00:00Z").getTime()).filter((t) => !Number.isNaN(t));
    const vals = allPts.map((p) => p.value);
    const minT = Math.min(...dates);
    const maxT = Math.max(...dates);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const vPad = minV === maxV ? Math.max(1, Math.abs(minV) * 0.05) : (maxV - minV) * 0.08;

    const x = d3.scaleLinear().domain([minT, maxT === minT ? minT + 86400_000 : maxT]).range([pad.left, svgW - pad.right]);
    const y = d3.scaleLinear().domain([minV - vPad, maxV + vPad]).range([svgH - pad.bottom, pad.top]);

    const curve = chartType === "step" ? d3.curveStepAfter : d3.curveMonotoneX;
    const lineGen = d3
      .line<{ date: string; value: number }>()
      .x((d) => x(new Date(d.date + "T00:00:00Z").getTime()))
      .y((d) => y(d.value))
      .curve(curve);

    const areaGen = d3
      .area<{ date: string; value: number }>()
      .x((d) => x(new Date(d.date + "T00:00:00Z").getTime()))
      .y0(svgH - pad.bottom)
      .y1((d) => y(d.value))
      .curve(curve);

    const yTicks = y.ticks(4);
    const xTickCount = 4;
    const xTicks: Array<{ t: number; label: string }> = [];
    for (let i = 0; i < xTickCount; i++) {
      const t = minT + ((maxT - minT) * i) / (xTickCount - 1);
      xTicks.push({ t, label: new Date(t).toISOString().slice(0, 10) });
    }

    return {
      x,
      y,
      yTicks,
      xTicks,
      paths: chartSeries.map((s) => ({
        ...s,
        linePath: lineGen(s.points) || "",
        areaPath: !isCompare && chartType === "area" ? areaGen(s.points) || "" : "",
      })),
    };
  }, [chartSeries, chartType, isCompare]);

  function handleSvgPointer(e: React.PointerEvent<SVGSVGElement>) {
    if (!geometry || !primaryPoints.length || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * svgW;
    const targetT = geometry.x.invert(px);
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < primaryPoints.length; i++) {
      const t = new Date(primaryPoints[i].date + "T00:00:00Z").getTime();
      const d = Math.abs(t - targetT);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    setScrubIdx(bestIdx);
  }

  function handleChartKeyDown(e: React.KeyboardEvent<SVGSVGElement>) {
    if (!primaryPoints.length) return;
    const cur = scrubIdx ?? primaryPoints.length - 1;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setScrubIdx(Math.max(0, cur - 1));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setScrubIdx(Math.min(primaryPoints.length - 1, cur + 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setScrubIdx(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setScrubIdx(primaryPoints.length - 1);
    } else if (e.key === "Escape") {
      setScrubIdx(null);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end pointer-events-none">
      {/* Backdrop on <1280px; subtle click-outside on desktop */}
      <div
        className="bw-fade-in fixed inset-0 pointer-events-auto xl:bg-transparent"
        style={{ backgroundColor: "var(--bw-scrim)" }}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={isCompare ? "Benchmark comparison drawer" : `${primary?.name || "Benchmark"} quick detail`}
        style={{ width: `min(100vw, ${drawerWidth}px)` }}
        className={cn(
          "bw-drawer-in pointer-events-auto relative z-10 flex h-full flex-col border-l border-[var(--bw-border-strong)] bg-[var(--bw-surface-elevated)] text-[var(--bw-ink)] shadow-2xl",
          isResizing && "select-none"
        )}
      >
        {/* Resizable left edge handle */}
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Resize detail panel"
          aria-valuemin={360}
          aria-valuemax={1080}
          aria-valuenow={drawerWidth}
          onPointerDown={startPointerResize}
          onKeyDown={handleResizeKeyDown}
          className="group absolute inset-y-0 left-0 z-20 hidden w-2.5 -translate-x-1 cursor-col-resize items-center justify-center sm:flex"
        >
          <span className="flex h-10 w-2 items-center justify-center rounded-full bg-[var(--bw-border-strong)] opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100">
            <GripVertical className="h-3 w-3 text-[var(--bw-ink)]" />
          </span>
        </div>

        {/* Sticky drawer header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--bw-border)] bg-[var(--bw-surface)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="bw-section-hd">{isCompare ? `Comparing ${loaded.length} benchmarks` : primary?.category || "Benchmark"}</span>
              {!isCompare && primary?.frequency && <Badge className="capitalize">{primary.frequency}</Badge>}
            </div>
            <h2 className="mt-0.5 truncate font-serif text-xl font-semibold tracking-tight text-[var(--bw-ink)]">
              {isCompare ? loaded.map((d) => d.name).join(" vs ") : primary?.name || "Loading…"}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!isCompare && primary && (
              <>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => {
                    toggleWatchlist(primary.id);
                    flashNotice(isWatched(primary.id) ? `Removed ${primary.name} from watchlist.` : `Watching ${primary.name}.`);
                  }}
                >
                  <Star
                    className="h-3.5 w-3.5"
                    fill={isWatched(primary.id) ? "currentColor" : "none"}
                    style={isWatched(primary.id) ? { color: "var(--bw-accent)" } : undefined}
                  />
                  {isWatched(primary.id) ? "Watching" : "Watch"}
                </Button>
                <Link href={`/commodity/${primary.id}`}>
                  <Button variant="primary" size="xs">
                    Full page
                    <ExternalLink className="h-3 w-3" />
                  </Button>
                </Link>
              </>
            )}
            {isCompare && loaded.length > 0 && (
              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  watchMany(loaded.map((d) => d.id));
                  flashNotice(`Added ${loaded.length} benchmarks to watchlist.`);
                }}
              >
                <Star className="h-3.5 w-3.5" />
                Watch all
              </Button>
            )}
            <Button variant="ghost" size="icon" aria-label="Close detail panel" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {isLoading && loaded.length === 0 ? (
            <div className="space-y-3 py-4">
              <div className="bw-skeleton h-8 w-48 rounded-md" />
              <div className="bw-skeleton h-52 w-full rounded-lg" />
              <div className="bw-skeleton h-24 w-full rounded-lg" />
            </div>
          ) : (
            <>
              {/* Live readout strip */}
              {!isCompare && primary && (
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="bw-num text-2xl font-semibold text-[var(--bw-ink)]">
                      {formatPrice(activePt?.raw ?? primary.price, 2)}{" "}
                      <span className="text-xs font-normal text-[var(--bw-ink-muted)]">
                        {primary.currency} / {primary.unit || "unit"}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--bw-ink-muted)]">
                      <span>{scrubIdx !== null ? "Selected" : "Latest"}:</span>
                      <span className="bw-date font-medium text-[var(--bw-ink)]">{activePt?.date || primary.date || "—"}</span>
                      {rangeDelta && (
                        <>
                          <DeltaBadge percent={rangeDelta.pct} />
                          <span className="bw-num">
                            {formatSignedDelta(rangeDelta.abs, 2)} {primary.currency} ({range})
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onOpenQuickVisual && loaded.length > 0 && (
                      <Button variant="outline" size="xs" onClick={() => onOpenQuickVisual(loaded)}>
                        <BarChart2 className="h-3.5 w-3.5" />
                        Quick visual
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        addBenchmarksToResearch(
                          loaded.map((d) => ({
                            id: d.id,
                            name: d.name,
                            price: d.price,
                            currency: d.currency,
                            unit: d.unit,
                            date: d.date,
                          }))
                        );
                        flashNotice("Saved snapshot to local research notes.");
                      }}
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      Add to research
                    </Button>
                  </div>
                </div>
              )}

              {/* Comparison mode switch & legend */}
              {isCompare && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SegmentedControl
                      ariaLabel="Comparison display mode"
                      value={compareMode}
                      onChange={setCompareMode}
                      options={[
                        { value: "percent", label: "% change" },
                        { value: "index", label: "Index 100" },
                        {
                          value: "value",
                          label: "Value",
                          disabled: !canCompareRawValue,
                          title: canCompareRawValue ? "Compare raw values" : "Requires matching currency and unit",
                        },
                      ]}
                    />
                    <div className="flex items-center gap-1.5">
                      {onOpenQuickVisual && loaded.length > 0 && (
                        <Button variant="outline" size="xs" onClick={() => onOpenQuickVisual(loaded)}>
                          <BarChart2 className="h-3.5 w-3.5" />
                          Quick visual
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => {
                          addBenchmarksToResearch(
                            loaded.map((d) => ({
                              id: d.id,
                              name: d.name,
                              price: d.price,
                              currency: d.currency,
                              unit: d.unit,
                              date: d.date,
                            }))
                          );
                          flashNotice("Saved comparison snapshot to local research notes.");
                        }}
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        Add to research
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {chartSeries.map((s) => {
                      const first = s.points[0];
                      const last = s.points[s.points.length - 1];
                      const pct = first && last && first.raw !== 0 ? ((last.raw - first.raw) / first.raw) * 100 : null;
                      return (
                        <div
                          key={s.item.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <svg width="18" height="4" aria-hidden="true">
                                <line
                                  x1="0"
                                  y1="2"
                                  x2="18"
                                  y2="2"
                                  stroke={s.color}
                                  strokeWidth="2.5"
                                  strokeDasharray={s.dash}
                                />
                              </svg>
                              <Link
                                href={`/commodity/${s.item.id}`}
                                className="truncate font-medium text-[var(--bw-ink)] hover:text-[var(--bw-accent)] hover:underline"
                              >
                                {s.item.name}
                              </Link>
                            </div>
                            <div className="bw-date mt-0.5 text-[10.5px] text-[var(--bw-ink-muted)]">
                              Base {first?.date || "—"}: {formatPrice(first?.raw, 2)} {s.item.currency}
                            </div>
                          </div>
                          <DeltaBadge percent={pct} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Range tabs with animated underline */}
              <div className="flex flex-wrap items-center gap-1 border-b border-[var(--bw-border)] pb-1">
                {DRAWER_RANGES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={range === r}
                    onClick={() => setRange(r)}
                    className={cn(
                      "bw-tab-underline bw-pressable rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                      range === r
                        ? "text-[var(--bw-accent)]"
                        : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                    )}
                  >
                    {r === "CUSTOM" ? "Custom" : r}
                  </button>
                ))}
              </div>

              {range === "CUSTOM" && (
                <div className="bw-content-in flex flex-wrap items-center gap-2 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-2.5 text-xs">
                  <label className="flex items-center gap-1.5">
                    <span className="text-[var(--bw-ink-muted)]">From</span>
                    <input
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="bw-date rounded border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span className="text-[var(--bw-ink-muted)]">To</span>
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="bw-date rounded border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2 py-1 text-xs"
                    />
                  </label>
                </div>
              )}

              {/* Interactive SVG chart surface */}
              <div className="bw-content-in rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-3">
                {geometry ? (
                  <svg
                    ref={svgRef}
                    tabIndex={0}
                    role="img"
                    aria-label="Interactive observation history chart. Use left and right arrow keys to inspect observations."
                    viewBox={`0 0 ${svgW} ${svgH}`}
                    className="h-[220px] w-full cursor-crosshair select-none focus-visible:outline-none"
                    onPointerMove={handleSvgPointer}
                    onPointerDown={handleSvgPointer}
                    onPointerLeave={() => setScrubIdx(null)}
                    onKeyDown={handleChartKeyDown}
                  >
                    {/* Horizontal grid & y-axis labels */}
                    {geometry.yTicks.map((tick) => {
                      const py = geometry.y(tick);
                      return (
                        <g key={tick}>
                          <line
                            x1={pad.left}
                            x2={svgW - pad.right}
                            y1={py}
                            y2={py}
                            stroke="var(--bw-chart-grid)"
                            strokeWidth="1"
                          />
                          <text
                            x={pad.left - 6}
                            y={py + 3}
                            textAnchor="end"
                            className="fill-[var(--bw-ink-subtle)] font-mono text-[9.5px]"
                          >
                            {isCompare && compareMode === "percent"
                              ? formatPercent(tick)
                              : formatPrice(tick, 1)}
                          </text>
                        </g>
                      );
                    })}

                    {/* X-axis labels */}
                    {geometry.xTicks.map((tk, i) => (
                      <text
                        key={i}
                        x={geometry.x(tk.t)}
                        y={svgH - 6}
                        textAnchor={i === 0 ? "start" : i === geometry.xTicks.length - 1 ? "end" : "middle"}
                        className="fill-[var(--bw-ink-subtle)] font-mono text-[9.5px]"
                      >
                        {tk.label}
                      </text>
                    ))}

                    {/* Series paths / bars / dots */}
                    {geometry.paths.map((s) => (
                      <g key={s.item.id}>
                        {s.areaPath && (
                          <path d={s.areaPath} fill="var(--bw-chart-area-top)" fillOpacity={0.35} />
                        )}
                        {!isCompare && chartType === "bars" ? (
                          s.points.map((p, idx) => {
                            const px = geometry.x(new Date(p.date + "T00:00:00Z").getTime());
                            const py = geometry.y(p.value);
                            const bw = Math.max(1.5, (svgW - pad.left - pad.right) / Math.max(10, s.points.length) - 1);
                            return (
                              <rect
                                key={idx}
                                x={px - bw / 2}
                                y={py}
                                width={bw}
                                height={Math.max(1, svgH - pad.bottom - py)}
                                fill={s.color}
                                fillOpacity={0.78}
                              />
                            );
                          })
                        ) : !isCompare && chartType === "dots" ? (
                          s.points.map((p, idx) => (
                            <circle
                              key={idx}
                              cx={geometry.x(new Date(p.date + "T00:00:00Z").getTime())}
                              cy={geometry.y(p.value)}
                              r={2.5}
                              fill={s.color}
                            />
                          ))
                        ) : (
                          <>
                            <path
                              d={s.linePath}
                              fill="none"
                              stroke={s.color}
                              strokeWidth="2"
                              strokeDasharray={s.dash}
                              strokeLinejoin="round"
                              strokeLinecap="round"
                            />
                            {showDots &&
                              s.points.length <= 160 &&
                              s.points.map((p, idx) => (
                                <circle
                                  key={idx}
                                  cx={geometry.x(new Date(p.date + "T00:00:00Z").getTime())}
                                  cy={geometry.y(p.value)}
                                  r={2.2}
                                  fill={s.color}
                                />
                              ))}
                          </>
                        )}
                      </g>
                    ))}

                    {/* Crosshair & active marker */}
                    {activePt && (
                      <>
                        <line
                          x1={geometry.x(new Date(activePt.date + "T00:00:00Z").getTime())}
                          x2={geometry.x(new Date(activePt.date + "T00:00:00Z").getTime())}
                          y1={pad.top}
                          y2={svgH - pad.bottom}
                          stroke="var(--bw-ink-muted)"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                        <circle
                          cx={geometry.x(new Date(activePt.date + "T00:00:00Z").getTime())}
                          cy={geometry.y(activePt.value)}
                          r={4.2}
                          fill={chartSeries[0]?.color || "var(--bw-accent)"}
                          stroke="var(--bw-surface-elevated)"
                          strokeWidth="2"
                        />
                      </>
                    )}
                  </svg>
                ) : (
                  <p className="py-12 text-center text-xs text-[var(--bw-ink-muted)]">
                    Not enough observations in this window.
                  </p>
                )}

                {/* Observation scrubber slider */}
                {primaryPoints.length > 1 && (
                  <div className="mt-2 flex items-center gap-2 border-t border-[var(--bw-border)] pt-2 text-[11px] text-[var(--bw-ink-muted)]">
                    <span className="bw-date">{primaryPoints[0]?.date}</span>
                    <input
                      type="range"
                      min={0}
                      max={primaryPoints.length - 1}
                      value={activeIdx}
                      aria-label="Scrub observation date"
                      onChange={(e) => setScrubIdx(Number(e.target.value))}
                      className="h-1.5 flex-1 cursor-pointer accent-[var(--bw-accent)]"
                    />
                    <span className="bw-date">{primaryPoints[primaryPoints.length - 1]?.date}</span>
                  </div>
                )}
              </div>

              {/* Collapsible Chart Settings */}
              {!isCompare && (
                <details className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3.5 py-2.5 text-xs">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-[var(--bw-ink)]">
                    <span className="inline-flex items-center gap-1.5">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--bw-ink-muted)]" />
                      Chart settings
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--bw-ink-muted)]" />
                  </summary>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--bw-border)] pt-3">
                    <SegmentedControl
                      ariaLabel="Drawer chart plot type"
                      value={chartType}
                      onChange={(v) => persistChartPrefs(v, showDots)}
                      options={[
                        { value: "area", label: "Area" },
                        { value: "line", label: "Line" },
                        { value: "step", label: "Step" },
                        { value: "dots", label: "Dots" },
                        { value: "bars", label: "Bars" },
                      ]}
                    />
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--bw-ink-muted)]">
                      <input
                        type="checkbox"
                        checked={showDots}
                        onChange={(e) => persistChartPrefs(chartType, e.target.checked)}
                      />
                      Observation dots
                    </label>
                  </div>
                </details>
              )}

              {/* Source & Context */}
              {!isCompare && primary && (
                <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="bw-section-hd">Source &amp; context</span>
                    {primary.source_url && (
                      <a
                        href={primary.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--bw-accent)] hover:underline"
                      >
                        Publisher <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <p className="mt-1.5 text-[var(--bw-ink-muted)]">
                    <strong className="text-[var(--bw-ink)]">{primary.source_name || "Official series"}</strong> ·{" "}
                    {primary.currency} / {primary.unit || "unit"} · {primary.history.length.toLocaleString()} retained observations.
                  </p>
                </div>
              )}

              {/* Expandable paginated Observation Table */}
              {!isCompare && primary && (
                <details className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3.5 py-2.5 text-xs">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-medium text-[var(--bw-ink)]">
                    <span>Observation table ({primaryPoints.length.toLocaleString()} in window)</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[var(--bw-ink-muted)]" />
                  </summary>
                  <div className="mt-3 max-h-64 overflow-y-auto border-t border-[var(--bw-border)] pt-2">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[var(--bw-border)] text-[10.5px] uppercase tracking-wider text-[var(--bw-ink-muted)]">
                          <th className="py-1.5 text-left font-mono">Date</th>
                          <th className="py-1.5 text-right font-mono">Value ({primary.currency})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--bw-border)]">
                        {[...primaryPoints]
                          .reverse()
                          .slice(0, visibleRows)
                          .map((pt) => (
                            <tr key={pt.date} className="hover:bg-[var(--bw-surface-muted)]/40">
                              <td className="bw-date py-1.5">{pt.date}</td>
                              <td className="bw-num py-1.5 text-right font-medium">{formatPrice(pt.raw, 4)}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                    {primaryPoints.length > visibleRows && (
                      <div className="mt-2 text-center">
                        <Button variant="outline" size="xs" onClick={() => setVisibleRows((v) => v + 25)}>
                          Show older observations ({primaryPoints.length - visibleRows} remaining)
                        </Button>
                      </div>
                    )}
                  </div>
                </details>
              )}
            </>
          )}
        </div>

        {/* Inline toast notice */}
        {notice && (
          <div className="bw-popover-in border-t border-[var(--bw-border)] bg-[var(--bw-accent-soft)] px-4 py-2 text-xs font-medium text-[var(--bw-accent)]">
            {notice}
          </div>
        )}
      </aside>
    </div>
  );
}
