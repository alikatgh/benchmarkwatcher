"use client";

import * as React from "react";
import {
  AreaSeries,
  BaselineSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  LineType,
  createChart,
  type IChartApi,
  type Time,
} from "lightweight-charts";
import { Calendar, Camera, ChevronDown, Download, RotateCcw, SlidersHorizontal } from "lucide-react";
import type { HistoryPoint } from "@benchmarkwatcher/api-client";
import {
  Button,
  SegmentedControl,
  cn,
  formatInteger,
  formatPercent,
  formatPrice,
  formatSignedDelta,
  usePreferences,
} from "@benchmarkwatcher/ui";
import { DEFAULT_CHART_SETTINGS, type ChartSettings } from "./chart-settings-dialog";

export type PlotStyle = "area" | "line" | "step" | "bars" | "dots" | "baseline";
export type DisplayMode = "value" | "percent";
export type TimeWindow = "1W" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "ALL" | "CUSTOM";

export interface OverlaySeries {
  id: string;
  name: string;
  color: string;
  history: HistoryPoint[];
}

const TIME_WINDOWS: TimeWindow[] = ["1W", "1M", "3M", "6M", "YTD", "1Y", "5Y", "ALL"];

function filterByWindow(
  points: HistoryPoint[],
  windowKey: TimeWindow,
  customStart?: string,
  customEnd?: string
): HistoryPoint[] {
  if (points.length === 0) return points;
  if (windowKey === "ALL") return points;
  if (windowKey === "CUSTOM") {
    const filtered = points.filter(
      (p) => (!customStart || p.date >= customStart) && (!customEnd || p.date <= customEnd)
    );
    return filtered.length > 0 ? filtered : points.slice(-1);
  }
  const latest = new Date(points[points.length - 1].date + "T00:00:00Z");
  if (Number.isNaN(latest.getTime())) return points;
  let cutoffStr = "";
  if (windowKey === "YTD") {
    cutoffStr = `${latest.getUTCFullYear()}-01-01`;
  } else {
    const daysMap: Record<Exclude<TimeWindow, "ALL" | "CUSTOM" | "YTD">, number> = {
      "1W": 7,
      "1M": 30,
      "3M": 90,
      "6M": 180,
      "1Y": 365,
      "5Y": 1826,
    };
    cutoffStr = new Date(latest.getTime() - daysMap[windowKey] * 86400_000).toISOString().slice(0, 10);
  }
  const filtered = points.filter((p) => p.date >= cutoffStr);
  return filtered.length > 0 ? filtered : points.slice(-1);
}

function toChartSeries(points: HistoryPoint[], mode: DisplayMode): Array<{ time: Time; value: number }> {
  if (points.length === 0) return [];
  const base = points[0].price;
  const dedup = new Map<string, number>();
  for (const pt of points) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(pt.date) || !Number.isFinite(pt.price)) continue;
    const val = mode === "percent" ? (base !== 0 ? ((pt.price - base) / base) * 100 : 0) : pt.price;
    dedup.set(pt.date, Number(val.toFixed(4)));
  }
  return Array.from(dedup.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([time, value]) => ({ time: time as Time, value }));
}

function exportWindowCsv(title: string, currency: string, unit: string, points: HistoryPoint[]) {
  const lines = [
    "date,value,currency,unit",
    ...points.map((p) => `${p.date},${p.price},${currency},"${(unit || "").replace(/"/g, '""')}"`),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-window.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportWindowExcel(title: string, currency: string, unit: string, points: HistoryPoint[]) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const rowsXml = points
    .map(
      (p) =>
        `<Row><Cell><Data ss:Type="String">${esc(p.date)}</Data></Cell><Cell><Data ss:Type="Number">${p.price}</Data></Cell><Cell><Data ss:Type="String">${esc(currency)}</Data></Cell><Cell><Data ss:Type="String">${esc(unit || "")}</Data></Cell></Row>`
    )
    .join("");
  const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Observations"><Table><Row><Cell><Data ss:Type="String">Date</Data></Cell><Cell><Data ss:Type="String">Value</Data></Cell><Cell><Data ss:Type="String">Currency</Data></Cell><Cell><Data ss:Type="String">Unit</Data></Cell></Row>${rowsXml}</Table></Worksheet></Workbook>`;
  const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-history.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

export function PriceChart({
  title,
  unit,
  currency,
  history,
  overlays = [],
  height = 380,
  settings = DEFAULT_CHART_SETTINGS,
  onOpenSettings,
  fullCsvUrl,
}: {
  title: string;
  unit: string;
  currency: string;
  history: HistoryPoint[];
  overlays?: OverlaySeries[];
  height?: number;
  settings?: ChartSettings;
  onOpenSettings?: () => void;
  fullCsvUrl?: string;
}) {
  const { resolvedTheme, market } = usePreferences();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const chartRef = React.useRef<IChartApi | null>(null);
  const [windowKey, setWindowKey] = React.useState<TimeWindow>("1Y");
  const [customOpen, setCustomOpen] = React.useState(false);
  const [customStart, setCustomStart] = React.useState("");
  const [customEnd, setCustomEnd] = React.useState("");
  const [plotStyle, setPlotStyle] = React.useState<PlotStyle>("area");
  const [mode, setMode] = React.useState<DisplayMode>("value");
  const [downloadMenuOpen, setDownloadMenuOpen] = React.useState(false);
  const [hoverPoint, setHoverPoint] = React.useState<{
    date: string;
    value: number;
    prevDiff: number | null;
    prevPct: number | null;
  } | null>(null);
  const [kbdIdx, setKbdIdx] = React.useState<number | null>(null);

  const effectiveMode: DisplayMode = overlays.length > 0 ? "percent" : mode;
  const effectiveHeight = settings.chartHeight || height;
  const windowed = React.useMemo(
    () => filterByWindow(history, windowKey, customStart, customEnd),
    [history, windowKey, customStart, customEnd]
  );

  // Map date -> index for prev-observation delta computation
  const pointLookup = React.useMemo(() => {
    const map = new Map<string, number>();
    windowed.forEach((pt, idx) => map.set(pt.date, idx));
    return map;
  }, [windowed]);

  // Dynamic window statistics (High, Low, Avg, Range, Count)
  const windowStats = React.useMemo(() => {
    const vals = windowed.map((p) => p.price).filter((v) => Number.isFinite(v));
    if (!vals.length) return null;
    const high = Math.max(...vals);
    const low = Math.min(...vals);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return { high, low, avg, range: high - low, count: vals.length };
  }, [windowed]);

  React.useEffect(() => {
    setKbdIdx(null);
  }, [windowed]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const cs = getComputedStyle(document.documentElement);
    const surface = cs.getPropertyValue("--bw-surface").trim() || "#faf8f5";
    const inkMuted = cs.getPropertyValue("--bw-ink-muted").trim() || "#5f5954";
    const grid = cs.getPropertyValue("--bw-chart-grid").trim() || "rgba(0,0,0,0.08)";
    const lineColor = settings.lineColor || cs.getPropertyValue("--bw-chart-line").trim() || "#0f5499";
    const areaTop = cs.getPropertyValue("--bw-chart-area-top").trim() || "rgba(15,84,153,0.22)";
    const areaBottom = cs.getPropertyValue("--bw-chart-area-bottom").trim() || "rgba(15,84,153,0.01)";
    const upColor = cs.getPropertyValue("--bw-delta-up").trim() || "#0d7680";
    const downColor = cs.getPropertyValue("--bw-delta-down").trim() || "#990f3d";
    const monoFont = cs.getPropertyValue("--font-jetbrains-mono").trim() || "JetBrains Mono, ui-monospace, monospace";

    const chart = createChart(el, {
      width: el.clientWidth || 640,
      height: effectiveHeight,
      layout: {
        background: { type: ColorType.Solid, color: surface },
        textColor: inkMuted,
        fontFamily: monoFont,
        fontSize: settings.fontSize,
      },
      grid: {
        vertLines: { color: grid, visible: settings.showVertGrid },
        horzLines: { color: grid, visible: settings.showHorzGrid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      handleScroll: settings.allowPan,
      handleScale: settings.allowZoom,
      rightPriceScale: {
        visible: settings.axisSide === "right",
        borderColor: grid,
        scaleMargins: { top: 0.14, bottom: 0.12 },
      },
      leftPriceScale: {
        visible: settings.axisSide === "left",
        borderColor: grid,
        scaleMargins: { top: 0.14, bottom: 0.12 },
      },
      timeScale: {
        borderColor: grid,
        timeVisible: false,
      },
      localization: {
        priceFormatter: (p: number) =>
          effectiveMode === "percent" ? formatPercent(p) : formatPrice(p, 2),
      },
    });
    chartRef.current = chart;

    const primaryData = toChartSeries(windowed, effectiveMode);
    const priceScaleId = settings.axisSide === "left" ? "left" : "right";

    let mainSeries;
    if (plotStyle === "area" && overlays.length === 0) {
      mainSeries = chart.addSeries(AreaSeries, {
        lineColor,
        topColor: areaTop,
        bottomColor: areaBottom,
        lineWidth: settings.lineWidth,
        pointMarkersVisible: settings.showPoints,
        priceScaleId,
      });
    } else if (plotStyle === "bars" && overlays.length === 0) {
      mainSeries = chart.addSeries(HistogramSeries, {
        color: lineColor,
        priceScaleId,
      });
    } else if (plotStyle === "baseline" && overlays.length === 0) {
      const baseVal = primaryData.length > 0 ? primaryData[0].value : 0;
      mainSeries = chart.addSeries(BaselineSeries, {
        baseValue: { type: "price", price: baseVal },
        topLineColor: upColor,
        bottomLineColor: downColor,
        topFillColor1: "rgba(13, 118, 128, 0.18)",
        topFillColor2: "rgba(13, 118, 128, 0.01)",
        bottomFillColor1: "rgba(153, 15, 61, 0.01)",
        bottomFillColor2: "rgba(153, 15, 61, 0.18)",
        lineWidth: settings.lineWidth,
        priceScaleId,
      });
    } else if (plotStyle === "dots" && overlays.length === 0) {
      mainSeries = chart.addSeries(LineSeries, {
        color: lineColor,
        lineVisible: false,
        pointMarkersVisible: true,
        pointMarkersRadius: 3,
        priceScaleId,
      });
    } else {
      mainSeries = chart.addSeries(LineSeries, {
        color: lineColor,
        lineWidth: settings.lineWidth,
        lineType: plotStyle === "step" ? LineType.WithSteps : LineType.Simple,
        pointMarkersVisible: settings.showPoints,
        priceScaleId,
      });
    }
    mainSeries.setData(primaryData);

    const overlayDashStyles = [LineStyle.Dashed, LineStyle.Dotted, LineStyle.LargeDashed];
    overlays.forEach((overlay, idx) => {
      const ovWindowed = filterByWindow(overlay.history, windowKey, customStart, customEnd);
      const ovData = toChartSeries(ovWindowed, "percent");
      if (ovData.length > 0) {
        const s = chart.addSeries(LineSeries, {
          color: overlay.color,
          lineWidth: 2,
          lineStyle: overlayDashStyles[idx % overlayDashStyles.length],
          title: overlay.name,
          priceScaleId,
        });
        s.setData(ovData);
      }
    });

    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.seriesData.size) {
        setHoverPoint(null);
        return;
      }
      const val = param.seriesData.get(mainSeries) as { value?: number } | undefined;
      if (val && typeof val.value === "number") {
        const dateStr = String(param.time);
        const idx = pointLookup.get(dateStr);
        let prevDiff: number | null = null;
        let prevPct: number | null = null;
        if (idx !== undefined && idx > 0) {
          const curRaw = windowed[idx].price;
          const prevRaw = windowed[idx - 1].price;
          prevDiff = curRaw - prevRaw;
          prevPct = prevRaw !== 0 ? (prevDiff / prevRaw) * 100 : null;
        }
        setHoverPoint({ date: dateStr, value: val.value, prevDiff, prevPct });
      }
    });

    const observer = new ResizeObserver(() => {
      if (el.clientWidth > 0) {
        chart.applyOptions({ width: el.clientWidth });
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [
    windowed,
    plotStyle,
    effectiveMode,
    overlays,
    windowKey,
    customStart,
    customEnd,
    resolvedTheme,
    market,
    effectiveHeight,
    settings,
    pointLookup,
  ]);

  function handleKeyboardInspect(e: React.KeyboardEvent<HTMLDivElement>) {
    if (!windowed.length) return;
    const cur = kbdIdx ?? windowed.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowLeft") next = Math.max(0, cur - 1);
    else if (e.key === "ArrowRight") next = Math.min(windowed.length - 1, cur + 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = windowed.length - 1;
    else if (e.key === "Escape") {
      setKbdIdx(null);
      setHoverPoint(null);
      return;
    } else {
      return;
    }
    e.preventDefault();
    setKbdIdx(next);
    const pt = windowed[next];
    const prev = next > 0 ? windowed[next - 1] : null;
    const base = windowed[0]?.price ?? 1;
    const val = effectiveMode === "percent" ? (base !== 0 ? ((pt.price - base) / base) * 100 : 0) : pt.price;
    const prevDiff = prev ? pt.price - prev.price : null;
    const prevPct = prev && prev.price !== 0 && prevDiff !== null ? (prevDiff / prev.price) * 100 : null;
    setHoverPoint({ date: pt.date, value: val, prevDiff, prevPct });
  }

  function handleReset() {
    chartRef.current?.timeScale().fitContent();
  }

  function handleSnapshot() {
    if (!chartRef.current) return;
    const canvas = chartRef.current.takeScreenshot();
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${windowKey.toLowerCase()}.png`;
    a.click();
  }

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-0.5">
          {TIME_WINDOWS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={windowKey === key}
              onClick={() => {
                setWindowKey(key);
                setCustomOpen(false);
              }}
              className={cn(
                "bw-pressable rounded px-2 py-1 font-mono text-[11px] font-medium cursor-pointer",
                windowKey === key
                  ? "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                  : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
              )}
            >
              {key}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={windowKey === "CUSTOM"}
            onClick={() => {
              setWindowKey("CUSTOM");
              setCustomOpen((v) => !v);
            }}
            className={cn(
              "bw-pressable inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium cursor-pointer",
              windowKey === "CUSTOM"
                ? "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
            )}
          >
            <Calendar className="h-3 w-3" />
            Custom
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <SegmentedControl
            ariaLabel="Plot style"
            value={overlays.length > 0 ? "line" : plotStyle}
            onChange={setPlotStyle}
            options={[
              { value: "area", label: "Area", disabled: overlays.length > 0 },
              { value: "line", label: "Line" },
              { value: "step", label: "Step", disabled: overlays.length > 0 },
              { value: "bars", label: "Bars", disabled: overlays.length > 0 },
              { value: "dots", label: "Dots", disabled: overlays.length > 0 },
              { value: "baseline", label: "Baseline", disabled: overlays.length > 0 },
            ]}
          />

          <SegmentedControl
            ariaLabel="Chart value mode"
            value={effectiveMode}
            onChange={setMode}
            options={[
              { value: "value", label: "Value", disabled: overlays.length > 0 },
              { value: "percent", label: "% change" },
            ]}
          />

          {onOpenSettings && (
            <Button variant="outline" size="xs" onClick={onOpenSettings} title="Chart settings (Shortcut: S)">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Settings
            </Button>
          )}

          <Button variant="outline" size="xs" onClick={handleReset} title="Reset chart zoom">
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>

          {/* Multi-format download menu */}
          <div className="relative">
            <Button
              variant="outline"
              size="xs"
              aria-expanded={downloadMenuOpen}
              onClick={() => setDownloadMenuOpen((v) => !v)}
            >
              <Download className="h-3.5 w-3.5" />
              Export
              <ChevronDown
                className={cn(
                  "h-3 w-3 transition-transform duration-150",
                  downloadMenuOpen && "rotate-180"
                )}
              />
            </Button>
            {downloadMenuOpen && (
              <div className="bw-popover-in absolute right-0 top-8 z-30 w-44 rounded-lg border border-[var(--bw-border-strong)] bg-[var(--bw-surface-elevated)] p-1 text-xs shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setDownloadMenuOpen(false);
                    exportWindowCsv(title, currency, unit, windowed);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--bw-surface-muted)] cursor-pointer"
                >
                  CSV ({windowKey} window)
                </button>
                {fullCsvUrl && (
                  <a
                    href={fullCsvUrl}
                    onClick={() => setDownloadMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--bw-surface-muted)]"
                  >
                    CSV (full history)
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDownloadMenuOpen(false);
                    exportWindowExcel(title, currency, unit, windowed);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--bw-surface-muted)] cursor-pointer"
                >
                  Excel (.xls)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDownloadMenuOpen(false);
                    handleSnapshot();
                  }}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-[var(--bw-surface-muted)] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  PNG image
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Custom Date Picker Popover */}
      {customOpen && windowKey === "CUSTOM" && (
        <div className="bw-content-in flex flex-wrap items-center gap-3 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5 text-xs">
          <label className="flex items-center gap-1.5">
            <span className="text-[var(--bw-ink-muted)]">From</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="bw-date rounded border border-[var(--bw-border)] bg-[var(--bw-surface)] px-2 py-1 text-xs"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-[var(--bw-ink-muted)]">To</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="bw-date rounded border border-[var(--bw-border)] bg-[var(--bw-surface)] px-2 py-1 text-xs"
            />
          </label>
          <Button variant="ghost" size="xs" onClick={() => { setCustomStart(""); setCustomEnd(""); }}>
            Clear dates
          </Button>
        </div>
      )}

      {/* Dynamic Window Statistics Bar */}
      {settings.showStatsBar && windowStats && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-3 py-1.5 text-[11px]">
          <span className="bw-section-hd">{windowKey} window</span>
          {settings.statHigh && (
            <span className="text-[var(--bw-ink-muted)]">
              High <strong className="bw-num text-[var(--bw-ink)]">{formatPrice(windowStats.high, 2)}</strong>
            </span>
          )}
          {settings.statLow && (
            <span className="text-[var(--bw-ink-muted)]">
              Low <strong className="bw-num text-[var(--bw-ink)]">{formatPrice(windowStats.low, 2)}</strong>
            </span>
          )}
          {settings.statAvg && (
            <span className="text-[var(--bw-ink-muted)]">
              Avg <strong className="bw-num text-[var(--bw-ink)]">{formatPrice(windowStats.avg, 2)}</strong>
            </span>
          )}
          {settings.statRange && (
            <span className="text-[var(--bw-ink-muted)]">
              Range <strong className="bw-num text-[var(--bw-ink)]">{formatPrice(windowStats.range, 2)}</strong>
            </span>
          )}
          {settings.statCount && (
            <span className="text-[var(--bw-ink-muted)]">
              Points <strong className="bw-num text-[var(--bw-ink)]">{formatInteger(windowStats.count)}</strong>
            </span>
          )}
        </div>
      )}

      {/* Crosshair inspection bar (Date, Value, Change vs prev) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--bw-ink-muted)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--bw-ink)]">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: settings.lineColor || "var(--bw-chart-line)" }}
            />
            {title}
          </span>
          {overlays.map((ov) => (
            <span key={ov.id} className="inline-flex items-center gap-1.5 font-medium text-[var(--bw-ink)]">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ov.color }} />
              {ov.name}
            </span>
          ))}
        </div>

        <div className="bw-num flex flex-wrap items-center gap-2.5">
          {hoverPoint ? (
            <>
              {settings.tooltipDate && (
                <span className="bw-date text-[var(--bw-ink-muted)]">{hoverPoint.date}</span>
              )}
              {settings.tooltipValue && (
                <span className="font-semibold text-[var(--bw-ink)]">
                  {effectiveMode === "percent"
                    ? formatPercent(hoverPoint.value)
                    : `${formatPrice(hoverPoint.value, 2)} ${currency}`}
                </span>
              )}
              {settings.tooltipPrevChange && hoverPoint.prevDiff !== null && (
                <span
                  className="text-[11px] font-medium"
                  style={{
                    color:
                      hoverPoint.prevDiff > 0
                        ? "var(--bw-delta-up)"
                        : hoverPoint.prevDiff < 0
                        ? "var(--bw-delta-down)"
                        : "var(--bw-ink-muted)",
                  }}
                >
                  {formatSignedDelta(hoverPoint.prevDiff, 2)}
                  {hoverPoint.prevPct !== null ? ` (${formatPercent(hoverPoint.prevPct)})` : ""} vs prev
                </span>
              )}
            </>
          ) : (
            <span>
              {windowed.length.toLocaleString()} observations · {unit || currency} · Focus &amp; use ←/→ to step
            </span>
          )}
        </div>
      </div>

      {/* Canvas mount (keyboard-focusable for ←/→/Home/End inspection) */}
      <div
        ref={containerRef}
        tabIndex={0}
        role="region"
        aria-label={`${title} interactive chart. Focus and press left or right arrow keys to inspect observations.`}
        onKeyDown={handleKeyboardInspect}
        className="w-full overflow-hidden rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] focus-visible:ring-2 focus-visible:ring-[var(--bw-accent)]"
        style={{ height: effectiveHeight }}
      />
    </div>
  );
}
