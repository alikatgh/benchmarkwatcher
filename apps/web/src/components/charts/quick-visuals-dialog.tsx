"use client";

import * as React from "react";
import * as d3 from "d3";
import { Camera, Code2, Download, FileSpreadsheet, RotateCcw, Save } from "lucide-react";
import type { CommodityDetail } from "@benchmarkwatcher/api-client";
import {
  Button,
  Dialog,
  DialogContent,
  Input,
  SegmentedControl,
  formatPrice,
} from "@benchmarkwatcher/ui";

type BuilderChartType = "line" | "area" | "bar" | "scatter" | "horizontal";

interface BuilderRow {
  label: string;
  value: number;
}

const DRAFT_KEY = "bw-visual-builder-draft-v1";

function parseDelimitedText(raw: string): BuilderRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows: BuilderRow[] = [];
  for (const line of lines) {
    const parts = line.includes("\t") ? line.split("\t") : line.split(",");
    if (parts.length < 2) continue;
    const label = parts[0].trim().replace(/^"|"$/g, "");
    const num = Number(parts[1].trim().replace(/[^0-9eE.+-]/g, ""));
    if (label && Number.isFinite(num)) rows.push({ label, value: num });
  }
  return rows;
}

export function QuickVisualsDialog({
  open,
  onOpenChange,
  items,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CommodityDetail[];
}) {
  const primary = items[0] ?? null;
  const [mode, setMode] = React.useState<"quick" | "builder">("quick");
  const [chartType, setChartType] = React.useState<BuilderChartType>("area");
  const [headline, setHeadline] = React.useState("");
  const [subtitle, setSubtitle] = React.useState("");
  const [sourceCredit, setSourceCredit] = React.useState("");
  const [footnote, setFootnote] = React.useState("");
  const [accentColor, setAccentColor] = React.useState("#0f5499");
  const [zeroBaseline, setZeroBaseline] = React.useState(false);
  const [maxRows, setMaxRows] = React.useState(24);
  const [customCsv, setCustomCsv] = React.useState("");
  const [customRows, setCustomRows] = React.useState<BuilderRow[] | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  React.useEffect(() => {
    if (!primary) return;
    setHeadline(items.length > 1 ? items.map((i) => i.name).join(" vs ") : primary.name);
    setSubtitle(
      items.length > 1
        ? `Latest observations (${primary.date || "recent"})`
        : `${primary.currency} / ${primary.unit || "unit"} · ${primary.frequency}`
    );
    setSourceCredit(`Source: ${primary.source_name || "BenchmarkWatcher public catalog"}`);
    setFootnote("Descriptive historical observations only.");
    setCustomRows(null);
    setCustomCsv("");
    setChartType(items.length > 1 ? "horizontal" : "area");
  }, [primary?.id, items.length]);

  const rows: BuilderRow[] = React.useMemo(() => {
    if (customRows && customRows.length > 0) return customRows.slice(0, maxRows);
    if (items.length > 1) {
      return items
        .filter((i) => typeof i.price === "number")
        .map((i) => ({ label: i.name, value: i.price as number }))
        .slice(0, maxRows);
    }
    if (!primary) return [];
    const slice = primary.history.slice(-Math.max(12, Math.min(260, maxRows * 4)));
    return slice.map((p) => ({ label: p.date, value: p.price }));
  }, [customRows, items, primary, maxRows]);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  }

  function handleApplyCsv() {
    const parsed = parseDelimitedText(customCsv);
    if (parsed.length < 2) {
      flash("Paste at least 2 rows of label,value (CSV or TSV).");
      return;
    }
    setCustomRows(parsed);
    flash(`Loaded ${parsed.length} custom rows.`);
  }

  function saveDraft() {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ chartType, headline, subtitle, sourceCredit, footnote, accentColor, zeroBaseline, maxRows, customCsv })
      );
      flash("Draft saved in this browser.");
    } catch {}
  }

  function restoreDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) {
        flash("No saved draft found.");
        return;
      }
      const d = JSON.parse(raw);
      if (d.chartType) setChartType(d.chartType);
      if (typeof d.headline === "string") setHeadline(d.headline);
      if (typeof d.subtitle === "string") setSubtitle(d.subtitle);
      if (typeof d.sourceCredit === "string") setSourceCredit(d.sourceCredit);
      if (typeof d.footnote === "string") setFootnote(d.footnote);
      if (typeof d.accentColor === "string") setAccentColor(d.accentColor);
      if (typeof d.zeroBaseline === "boolean") setZeroBaseline(d.zeroBaseline);
      if (typeof d.maxRows === "number") setMaxRows(d.maxRows);
      if (typeof d.customCsv === "string") {
        setCustomCsv(d.customCsv);
        const parsed = parseDelimitedText(d.customCsv);
        if (parsed.length >= 2) setCustomRows(parsed);
      }
      flash("Draft restored.");
    } catch {}
  }

  function exportSvg() {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    const meta = document.createElementNS("http://www.w3.org/2000/svg", "metadata");
    meta.textContent = JSON.stringify({
      generator: "BenchmarkWatcher Graphic Builder",
      headline,
      subtitle,
      sourceCredit,
      footnote,
      chartType,
      exportedAt: new Date().toISOString(),
    });
    clone.insertBefore(meta, clone.firstChild);
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`;
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(headline || "benchmark-graphic").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPng2x() {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 760 * 2;
      canvas.height = 420 * 2;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(2, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 760, 420);
      ctx.drawImage(img, 0, 0, 760, 420);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${(headline || "benchmark-graphic").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-2x.png`;
      a.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  }

  // Render SVG chart geometry
  const W = 760;
  const H = 420;
  const plot = { top: 86, right: 28, bottom: 72, left: chartType === "horizontal" ? 168 : 64 };
  const values = rows.map((r) => r.value);
  const minVal = values.length ? (zeroBaseline ? Math.min(0, ...values) : Math.min(...values)) : 0;
  const maxVal = values.length ? Math.max(...values) : 1;
  const safeMax = maxVal === minVal ? minVal + 1 : maxVal;

  const xLinear = d3.scaleLinear().domain([0, Math.max(1, rows.length - 1)]).range([plot.left, W - plot.right]);
  const yLinear = d3.scaleLinear().domain([minVal, safeMax]).nice().range([H - plot.bottom, plot.top]);

  const linePath =
    rows.length >= 2
      ? d3
          .line<BuilderRow>()
          .x((_, i) => xLinear(i))
          .y((d) => yLinear(d.value))
          .curve(d3.curveMonotoneX)(rows) || ""
      : "";

  const areaPath =
    rows.length >= 2
      ? d3
          .area<BuilderRow>()
          .x((_, i) => xLinear(i))
          .y0(H - plot.bottom)
          .y1((d) => yLinear(d.value))
          .curve(d3.curveMonotoneX)(rows) || ""
      : "";

  const horizRows = rows.slice(0, Math.min(14, maxRows));
  const horizMax = Math.max(1e-6, ...horizRows.map((r) => Math.abs(r.value)));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="quick-visuals-modal"
        title={mode === "quick" ? "Quick visual" : "Editorial graphic builder"}
        description="Inspect a publication-ready graphic, paste custom CSV/TSV rows, or export 2× PNG and metadata-embedded SVG."
        className="w-[min(960px,calc(100vw-2rem))]"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentedControl
              ariaLabel="Visual studio mode"
              value={mode}
              onChange={setMode}
              options={[
                { value: "quick", label: "Quick visual" },
                { value: "builder", label: "Graphic builder" },
              ]}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <SegmentedControl
                ariaLabel="Chart type"
                value={chartType}
                onChange={setChartType}
                options={[
                  { value: "area", label: "Area" },
                  { value: "line", label: "Line" },
                  { value: "bar", label: "Bars" },
                  { value: "scatter", label: "Scatter" },
                  { value: "horizontal", label: "Ranked" },
                ]}
              />
              <Button variant="outline" size="xs" onClick={exportSvg}>
                <Code2 className="h-3.5 w-3.5" />
                SVG
              </Button>
              <Button variant="primary" size="xs" onClick={exportPng2x}>
                <Camera className="h-3.5 w-3.5" />
                2× PNG
              </Button>
            </div>
          </div>

          <div className={mode === "builder" ? "grid grid-cols-1 gap-4 lg:grid-cols-12" : ""}>
            {mode === "builder" && (
              <div className="space-y-3 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-3.5 text-xs lg:col-span-4">
                <div className="space-y-1">
                  <label className="bw-section-hd block">Headline</label>
                  <Input value={headline} onChange={(e) => setHeadline(e.target.value)} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <label className="bw-section-hd block">Subtitle</label>
                  <Input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <label className="bw-section-hd block">Source credit</label>
                  <Input value={sourceCredit} onChange={(e) => setSourceCredit(e.target.value)} className="h-8 text-xs" />
                </div>
                <div className="space-y-1">
                  <label className="bw-section-hd block">Footnote</label>
                  <Input value={footnote} onChange={(e) => setFootnote(e.target.value)} className="h-8 text-xs" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-2">
                    <span className="text-[var(--bw-ink-muted)]">Color</span>
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-7 w-9 cursor-pointer rounded border border-[var(--bw-border)]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 text-[var(--bw-ink-muted)]">
                    <input type="checkbox" checked={zeroBaseline} onChange={(e) => setZeroBaseline(e.target.checked)} />
                    Zero baseline
                  </label>
                </div>

                <div className="space-y-1">
                  <label className="flex items-center justify-between text-[var(--bw-ink-muted)]">
                    <span>Max rows / points</span>
                    <span className="bw-num">{maxRows}</span>
                  </label>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={maxRows}
                    onChange={(e) => setMaxRows(Number(e.target.value))}
                    className="w-full accent-[var(--bw-accent)]"
                  />
                </div>

                <div className="space-y-1.5 border-t border-[var(--bw-border)] pt-2.5">
                  <label className="bw-section-hd flex items-center gap-1.5">
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Paste CSV / TSV data
                  </label>
                  <textarea
                    rows={3}
                    value={customCsv}
                    onChange={(e) => setCustomCsv(e.target.value)}
                    placeholder={"2025-01, 2710\n2025-02, 2890"}
                    className="w-full rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2 font-mono text-[11px] text-[var(--bw-ink)]"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="outline" size="xs" onClick={handleApplyCsv}>
                      Apply CSV
                    </Button>
                    {customRows && (
                      <Button variant="ghost" size="xs" onClick={() => setCustomRows(null)}>
                        Reset data
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 border-t border-[var(--bw-border)] pt-2.5">
                  <Button variant="outline" size="xs" onClick={saveDraft}>
                    <Save className="h-3.5 w-3.5" />
                    Save draft
                  </Button>
                  <Button variant="outline" size="xs" onClick={restoreDraft}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore
                  </Button>
                </div>
                {notice && <p className="text-[11px] font-medium text-[var(--bw-accent)]">{notice}</p>}
              </div>
            )}

            <div className={mode === "builder" ? "lg:col-span-8" : ""}>
              <div className="overflow-hidden rounded-lg border border-[var(--bw-border)] bg-white p-2 text-[#1f2328]">
                <svg
                  ref={svgRef}
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox={`0 0 ${W} ${H}`}
                  className="w-full"
                >
                  <rect width={W} height={H} fill="#ffffff" />
                  <text x={24} y={34} fill="#1f2328" fontSize="20" fontWeight="600" fontFamily="Georgia, serif">
                    {headline || "Benchmark graphic"}
                  </text>
                  <text x={24} y={56} fill="#57606a" fontSize="12" fontFamily="system-ui, sans-serif">
                    {subtitle}
                  </text>
                  <line x1={24} x2={W - 24} y1={68} y2={68} stroke="#e5e7eb" strokeWidth="1" />

                  {chartType === "horizontal" ? (
                    horizRows.map((row, idx) => {
                      const rowH = Math.min(24, (H - plot.top - plot.bottom) / Math.max(1, horizRows.length));
                      const y = plot.top + idx * rowH;
                      const barW = (Math.abs(row.value) / horizMax) * (W - plot.left - plot.right - 70);
                      return (
                        <g key={`${row.label}-${idx}`}>
                          <text x={plot.left - 8} y={y + rowH * 0.68} textAnchor="end" fill="#1f2328" fontSize="11" fontFamily="system-ui, sans-serif">
                            {row.label.slice(0, 24)}
                          </text>
                          <rect x={plot.left} y={y + 3} width={Math.max(2, barW)} height={Math.max(8, rowH - 6)} rx={2} fill={accentColor} fillOpacity={0.86} />
                          <text x={plot.left + barW + 6} y={y + rowH * 0.68} fill="#57606a" fontSize="10.5" fontFamily="monospace">
                            {formatPrice(row.value, 2)}
                          </text>
                        </g>
                      );
                    })
                  ) : (
                    <>
                      {yLinear.ticks(5).map((t) => (
                        <g key={t}>
                          <line x1={plot.left} x2={W - plot.right} y1={yLinear(t)} y2={yLinear(t)} stroke="#eef1f4" />
                          <text x={plot.left - 8} y={yLinear(t) + 3} textAnchor="end" fill="#6b7280" fontSize="10" fontFamily="monospace">
                            {formatPrice(t, 1)}
                          </text>
                        </g>
                      ))}
                      {chartType === "area" && areaPath && (
                        <path d={areaPath} fill={accentColor} fillOpacity={0.16} />
                      )}
                      {(chartType === "line" || chartType === "area") && linePath && (
                        <path d={linePath} fill="none" stroke={accentColor} strokeWidth="2.2" />
                      )}
                      {chartType === "bar" &&
                        rows.map((r, i) => {
                          const bw = Math.max(2, (W - plot.left - plot.right) / Math.max(8, rows.length) - 1.5);
                          const py = yLinear(r.value);
                          return (
                            <rect
                              key={i}
                              x={xLinear(i) - bw / 2}
                              y={py}
                              width={bw}
                              height={Math.max(1, H - plot.bottom - py)}
                              fill={accentColor}
                              fillOpacity={0.8}
                            />
                          );
                        })}
                      {chartType === "scatter" &&
                        rows.map((r, i) => (
                          <circle key={i} cx={xLinear(i)} cy={yLinear(r.value)} r={3} fill={accentColor} />
                        ))}
                      {rows.length > 0 && (
                        <>
                          <text x={plot.left} y={H - plot.bottom + 18} fill="#6b7280" fontSize="10" fontFamily="monospace">
                            {rows[0].label}
                          </text>
                          <text x={W - plot.right} y={H - plot.bottom + 18} textAnchor="end" fill="#6b7280" fontSize="10" fontFamily="monospace">
                            {rows[rows.length - 1].label}
                          </text>
                        </>
                      )}
                    </>
                  )}

                  <line x1={24} x2={W - 24} y1={H - 42} y2={H - 42} stroke="#e5e7eb" strokeWidth="1" />
                  <text x={24} y={H - 24} fill="#57606a" fontSize="10.5" fontFamily="system-ui, sans-serif">
                    {sourceCredit}
                  </text>
                  <text x={W - 24} y={H - 24} textAnchor="end" fill="#6b7280" fontSize="10" fontFamily="system-ui, sans-serif">
                    {footnote}
                  </text>
                </svg>
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--bw-ink-muted)]">
                <span className="bw-num">{rows.length} plotted observations</span>
                {mode === "quick" && (
                  <Button variant="outline" size="xs" onClick={() => setMode("builder")}>
                    <Download className="h-3 w-3" />
                    Customize graphic
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
