"use client";

import * as React from "react";
import * as d3 from "d3";
import type { HistoryPoint } from "@benchmarkwatcher/api-client";

export function Sparkline({
  points,
  changePercent,
  width = 104,
  height = 30,
  className,
}: {
  points: HistoryPoint[];
  changePercent?: number | null;
  width?: number;
  height?: number;
  className?: string;
}) {
  const uid = React.useId().replace(/:/g, "");

  const computed = React.useMemo(() => {
    if (!points || points.length < 2) return null;
    const padX = 2;
    const padY = 3;
    const values = points.map((p) => p.price);
    const min = Math.min(...values);
    const max = Math.max(...values);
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

    const lineGen = d3
      .line<HistoryPoint>()
      .x((_, i) => x(i))
      .y((d) => y(d.price))
      .curve(d3.curveMonotoneX);

    const areaGen = d3
      .area<HistoryPoint>()
      .x((_, i) => x(i))
      .y0(height - padY)
      .y1((d) => y(d.price))
      .curve(d3.curveMonotoneX);

    const lastIdx = points.length - 1;
    return {
      linePath: lineGen(points) || "",
      areaPath: areaGen(points) || "",
      lastX: x(lastIdx),
      lastY: y(points[lastIdx].price),
    };
  }, [points, width, height]);

  if (!computed) {
    return (
      <span className="inline-block text-[11px] text-[var(--bw-ink-subtle)]">—</span>
    );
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
      <path d={computed.areaPath} fill={`url(#spark-${uid})`} />
      <path
        d={computed.linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={computed.lastX} cy={computed.lastY} r="2.2" fill={strokeColor} />
    </svg>
  );
}
