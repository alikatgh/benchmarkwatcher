"use client";

import * as React from "react";
import * as d3 from "d3";
import type { HistoryPoint } from "@benchmarkwatcher/api-client";

export type SparklineStyle = "area" | "line" | "step" | "bar" | "range";

export function Sparkline({
  points,
  changePercent,
  width = 104,
  height = 30,
  style = "area",
  showMA = false,
  showHighLow = false,
  className,
}: {
  points: HistoryPoint[];
  changePercent?: number | null;
  width?: number;
  height?: number;
  style?: SparklineStyle;
  showMA?: boolean;
  showHighLow?: boolean;
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, "");

  const computed = React.useMemo(() => {
    if (!points || points.length < 2) return null;
    const padX = 3;
    const padY = 4;
    const values = points.map((p) => p.price);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const domainMin = min === max ? min - 1 : min;
    const domainMax = min === max ? max + 1 : max;

    const x = d3
      .scaleLinear()
      .domain([0, points.length - 1])
      .range([padX, width - padX]);
    const y = d3
      .scaleLinear()
      .domain([domainMin, domainMax])
      .range([height - padY, padY]);

    const curve = style === "step" ? d3.curveStepAfter : d3.curveMonotoneX;

    const lineGen = d3
      .line<HistoryPoint>()
      .x((_, i) => x(i))
      .y((d) => y(d.price))
      .curve(curve);

    const areaGen = d3
      .area<HistoryPoint>()
      .x((_, i) => x(i))
      .y0(height - padY)
      .y1((d) => y(d.price))
      .curve(curve);

    let maPath = "";
    if (showMA && points.length >= 4) {
      const maPts = points.map((_, idx) => {
        const start = Math.max(0, idx - 6);
        const slice = values.slice(start, idx + 1);
        return { x: x(idx), y: y(slice.reduce((a, b) => a + b, 0) / slice.length) };
      });
      maPath =
        d3
          .line<{ x: number; y: number }>()
          .x((d) => d.x)
          .y((d) => d.y)
          .curve(d3.curveMonotoneX)(maPts) || "";
    }

    let minIdx = 0;
    let maxIdx = 0;
    for (let i = 1; i < values.length; i++) {
      if (values[i] < values[minIdx]) minIdx = i;
      if (values[i] > values[maxIdx]) maxIdx = i;
    }

    const barWidth = Math.max(1.5, (width - padX * 2) / points.length - 1);
    const bars =
      style === "bar"
        ? points.map((pt, i) => ({
            x: x(i) - barWidth / 2,
            y: y(pt.price),
            h: Math.max(1.5, height - padY - y(pt.price)),
          }))
        : [];

    const lastIdx = points.length - 1;
    return {
      linePath: lineGen(points) || "",
      areaPath: areaGen(points) || "",
      maPath,
      bars,
      barWidth,
      meanY: y(mean),
      minPt: { x: x(minIdx), y: y(values[minIdx]) },
      maxPt: { x: x(maxIdx), y: y(values[maxIdx]) },
      lastX: x(lastIdx),
      lastY: y(points[lastIdx].price),
    };
  }, [points, width, height, style, showMA]);

  if (!computed) {
    return <span className="inline-block text-[11px] text-[var(--bw-ink-subtle)]">—</span>;
  }

  const strokeColor =
    changePercent === null || changePercent === undefined
      ? "var(--bw-chart-line)"
      : changePercent > 0
      ? "var(--bw-delta-up)"
      : changePercent < 0
      ? "var(--bw-delta-down)"
      : "var(--bw-chart-line)";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      role="img"
      aria-label="Historical observation sparkline"
    >
      <defs>
        <linearGradient id={`spark-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
        </linearGradient>
      </defs>

      {style === "range" && (
        <line
          x1={3}
          x2={width - 3}
          y1={computed.meanY}
          y2={computed.meanY}
          stroke="var(--bw-ink-subtle)"
          strokeDasharray="2 2"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
      )}

      {style === "bar" ? (
        computed.bars.map((b, idx) => (
          <rect
            key={idx}
            x={b.x}
            y={b.y}
            width={computed.barWidth}
            height={b.h}
            rx={0.75}
            fill={strokeColor}
            fillOpacity={0.72}
          />
        ))
      ) : (
        <>
          {(style === "area" || style === "range") && (
            <path d={computed.areaPath} fill={`url(#spark-${uid})`} />
          )}
          <path
            d={computed.linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {computed.maPath && (
            <path
              d={computed.maPath}
              fill="none"
              stroke="var(--bw-ink-muted)"
              strokeWidth="1"
              strokeDasharray="2.5 2"
              strokeOpacity="0.7"
            />
          )}
          <circle cx={computed.lastX} cy={computed.lastY} r="2.2" fill={strokeColor} />
        </>
      )}

      {showHighLow && (
        <>
          <circle cx={computed.maxPt.x} cy={computed.maxPt.y} r="2" fill="var(--bw-delta-up)" />
          <circle cx={computed.minPt.x} cy={computed.minPt.y} r="2" fill="var(--bw-delta-down)" />
        </>
      )}
    </svg>
  );
}
