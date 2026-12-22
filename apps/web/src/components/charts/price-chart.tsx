"use client";

import * as React from "react";
import {
  AreaSeries,
  BaselineSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  createChart,
  type IChartApi,
  type Time,
} from "lightweight-charts";
import { Camera, RotateCcw } from "lucide-react";
import type { HistoryPoint } from "@benchmarkwatcher/api-client";
import { Button, formatPercent, formatPrice, usePreferences } from "@benchmarkwatcher/ui";

export type PlotStyle = "area" | "line" | "bars" | "baseline";
export type DisplayMode = "value" | "percent";
export type TimeWindow = "1W" | "1M" | "3M" | "6M" | "1Y" | "ALL";

export interface OverlaySeries {
  id: string;
  name: string;
  color: string;
  history: HistoryPoint[];
}

function filterByWindow(points: HistoryPoint[], windowKey: TimeWindow): HistoryPoint[] {
  if (windowKey === "ALL" || points.length === 0) return points;
  const daysMap: Record<Exclude<TimeWindow, "ALL">, number> = {
    "1W": 7,
    "1M": 30,
    "3M": 90,
    "6M": 180,
    "1Y": 365,
  };
  const latest = new Date(points[points.length - 1].date + "T00:00:00Z");
  if (Number.isNaN(latest.getTime())) return points;
  const cutoff = new Date(latest.getTime() - daysMap[windowKey] * 86400_000);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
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

export function PriceChart({
  title,
  unit,
  currency,
  history,
  overlays = [],
  height = 380,
}: {
  title: string;
  unit: string;
  currency: string;
  history: HistoryPoint[];
  overlays?: OverlaySeries[];
  height?: number;
}) {
  const { theme, market } = usePreferences();
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const chartRef = React.useRef<IChartApi | null>(null);
  const [windowKey, setWindowKey] = React.useState<TimeWindow>("1Y");
  const [plotStyle, setPlotStyle] = React.useState<PlotStyle>("area");
  const [mode, setMode] = React.useState<DisplayMode>("value");
  const [hoverPoint, setHoverPoint] = React.useState<{ date: string; value: number } | null>(null);

  const effectiveMode: DisplayMode = overlays.length > 0 ? "percent" : mode;
  const windowed = React.useMemo(() => filterByWindow(history, windowKey), [history, windowKey]);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const cs = getComputedStyle(document.documentElement);
    const surface = cs.getPropertyValue("--bw-surface").trim() || "#faf8f5";
    const inkMuted = cs.getPropertyValue("--bw-ink-muted").trim() || "#5f5954";
    const grid = cs.getPropertyValue("--bw-chart-grid").trim() || "rgba(0,0,0,0.08)";
    const lineColor = cs.getPropertyValue("--bw-chart-line").trim() || "#0f5499";
    const areaTop = cs.getPropertyValue("--bw-chart-area-top").trim() || "rgba(15,84,153,0.22)";
    const areaBottom = cs.getPropertyValue("--bw-chart-area-bottom").trim() || "rgba(15,84,153,0.01)";
    const upColor = cs.getPropertyValue("--bw-delta-up").trim() || "#0d7680";
    const downColor = cs.getPropertyValue("--bw-delta-down").trim() || "#990f3d";

    const chart = createChart(el, {
      width: el.clientWidth || 640,
      height,
      layout: {
        background: { type: ColorType.Solid, color: surface },
        textColor: inkMuted,
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: grid },
        horzLines: { color: grid },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        borderColor: grid,
        scaleMargins: {
          top: 0.14,
          bottom: 0.12,
        },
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

    let mainSeries;
    if (plotStyle === "area" && overlays.length === 0) {
      mainSeries = chart.addSeries(AreaSeries, {
        lineColor,
        topColor: areaTop,
        bottomColor: areaBottom,
        lineWidth: 2,
      });
    } else if (plotStyle === "bars" && overlays.length === 0) {
      mainSeries = chart.addSeries(HistogramSeries, {
        color: lineColor,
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
      });
    } else {
      mainSeries = chart.addSeries(LineSeries, {
        color: lineColor,
        lineWidth: 2,
      });
    }
    mainSeries.setData(primaryData);

    for (const overlay of overlays) {
      const ovWindowed = filterByWindow(overlay.history, windowKey);
      const ovData = toChartSeries(ovWindowed, "percent");
      if (ovData.length > 0) {
        const s = chart.addSeries(LineSeries, {
          color: overlay.color,
          lineWidth: 2,
          title: overlay.name,
        });
        s.setData(ovData);
      }
    }

    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || !param.seriesData.size) {
        setHoverPoint(null);
        return;
      }
      const val = param.seriesData.get(mainSeries) as { value?: number } | undefined;
      if (val && typeof val.value === "number") {
        setHoverPoint({ date: String(param.time), value: val.value });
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
  }, [windowed, plotStyle, effectiveMode, overlays, windowKey, theme, market, height]);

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
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-0.5">
          {(["1W", "1M", "3M", "6M", "1Y", "ALL"] as TimeWindow[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setWindowKey(key)}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                windowKey === key
                  ? "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                  : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
              }`}
            >
              {key}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-0.5">
            {(
              [
                ["area", "Area"],
                ["line", "Line"],
                ["bars", "Bars"],
                ["baseline", "Baseline"],
              ] as Array<[PlotStyle, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                disabled={overlays.length > 0 && key !== "line"}
                onClick={() => setPlotStyle(key)}
                className={`rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40 ${
                  (overlays.length > 0 ? key === "line" : plotStyle === key)
                    ? "bg-[var(--bw-surface-muted)] text-[var(--bw-ink)]"
                    : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-0.5">
            <button
              type="button"
              disabled={overlays.length > 0}
              onClick={() => setMode("value")}
              className={`rounded px-2 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-40 ${
                effectiveMode === "value"
                  ? "bg-[var(--bw-surface-muted)] text-[var(--bw-ink)]"
                  : "text-[var(--bw-ink-muted)]"
              }`}
            >
              Value
            </button>
            <button
              type="button"
              onClick={() => setMode("percent")}
              className={`rounded px-2 py-1 text-[11px] font-medium cursor-pointer ${
                effectiveMode === "percent"
                  ? "bg-[var(--bw-surface-muted)] text-[var(--bw-ink)]"
                  : "text-[var(--bw-ink-muted)]"
              }`}
            >
              % change
            </button>
          </div>

          <Button variant="outline" size="xs" onClick={handleReset} title="Reset chart zoom">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <Button variant="outline" size="xs" onClick={handleSnapshot} title="Save PNG chart">
            <Camera className="h-3.5 w-3.5" />
            PNG
          </Button>
        </div>
      </div>

      {/* Crosshair inspection bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--bw-ink-muted)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--bw-ink)]">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: "var(--bw-chart-line)" }}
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
        <div className="bw-num flex items-center gap-2">
          {hoverPoint ? (
            <>
              <span className="bw-date font-mono text-[var(--bw-ink-muted)]">{hoverPoint.date}</span>
              <span className="font-semibold text-[var(--bw-ink)]">
                {effectiveMode === "percent"
                  ? formatPercent(hoverPoint.value)
                  : `${formatPrice(hoverPoint.value, 2)} ${currency}`}
              </span>
            </>
          ) : (
            <span>
              {windowed.length.toLocaleString()} observations · {unit || currency}
            </span>
          )}
        </div>
      </div>

      {/* Canvas mount */}
      <div
        ref={containerRef}
        className="w-full overflow-hidden rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)]"
        style={{ height }}
      />
    </div>
  );
}
