"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Button, Dialog, DialogContent, SegmentedControl, cn } from "@benchmarkwatcher/ui";

export interface ChartSettings {
  preset: "theme" | "bloomberg" | "ocean" | "forest" | "paper";
  lineColor: string;
  lineWidth: 1 | 2 | 3 | 4;
  showPoints: boolean;
  axisSide: "right" | "left";
  showHorzGrid: boolean;
  showVertGrid: boolean;
  fontSize: number;
  showStatsBar: boolean;
  statHigh: boolean;
  statLow: boolean;
  statAvg: boolean;
  statRange: boolean;
  statCount: boolean;
  tooltipDate: boolean;
  tooltipValue: boolean;
  tooltipPrevChange: boolean;
  allowZoom: boolean;
  allowPan: boolean;
  chartHeight: number;
}

export const DEFAULT_CHART_SETTINGS: ChartSettings = {
  preset: "theme",
  lineColor: "",
  lineWidth: 2,
  showPoints: false,
  axisSide: "right",
  showHorzGrid: true,
  showVertGrid: true,
  fontSize: 11,
  showStatsBar: true,
  statHigh: true,
  statLow: true,
  statAvg: true,
  statRange: true,
  statCount: true,
  tooltipDate: true,
  tooltipValue: true,
  tooltipPrevChange: true,
  allowZoom: true,
  allowPan: true,
  chartHeight: 400,
};

const PRESET_COLORS: Record<ChartSettings["preset"], { label: string; color: string }> = {
  theme: { label: "Theme default", color: "" },
  bloomberg: { label: "Bloomberg", color: "#ff9f38" },
  ocean: { label: "Ocean", color: "#0284c7" },
  forest: { label: "Forest", color: "#15803d" },
  paper: { label: "Paper", color: "#990f3d" },
};

const STORAGE_KEY = "bw-chart-settings-v1";

export function loadChartSettings(): ChartSettings {
  if (typeof window === "undefined") return DEFAULT_CHART_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CHART_SETTINGS;
    return { ...DEFAULT_CHART_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CHART_SETTINGS;
  }
}

export function saveChartSettings(next: ChartSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
}

type SettingsTab = "style" | "axes" | "stats" | "tooltip" | "controls";

export function ChartSettingsDialog({
  open,
  onOpenChange,
  settings,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: ChartSettings;
  onChange: (next: ChartSettings) => void;
}) {
  const [tab, setTab] = React.useState<SettingsTab>("style");

  function patch(partial: Partial<ChartSettings>) {
    const next = { ...settings, ...partial };
    onChange(next);
    saveChartSettings(next);
  }

  function reset() {
    onChange(DEFAULT_CHART_SETTINGS);
    saveChartSettings(DEFAULT_CHART_SETTINGS);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="chart-settings-modal"
        title="Chart settings"
        description="Customize chart styling, axes, window statistics, crosshair readout, and interaction controls (Shortcut: S)."
        className="w-[min(560px,calc(100vw-2rem))]"
      >
        <div className="space-y-4">
          <SegmentedControl
            ariaLabel="Chart settings tabs"
            value={tab}
            onChange={setTab}
            className="w-full"
            options={[
              { value: "style", label: "Style" },
              { value: "axes", label: "Axes" },
              { value: "stats", label: "Stats" },
              { value: "tooltip", label: "Tooltip" },
              { value: "controls", label: "Controls" },
            ]}
          />

          <div className="bw-content-in min-h-[210px] space-y-4 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-4 text-xs">
            {tab === "style" && (
              <>
                <div className="space-y-1.5">
                  <div className="bw-section-hd">Color preset</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(PRESET_COLORS) as Array<ChartSettings["preset"]>).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => patch({ preset: key, lineColor: PRESET_COLORS[key].color })}
                        className={cn(
                          "bw-pressable inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs cursor-pointer",
                          settings.preset === key
                            ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] font-medium text-[var(--bw-accent)]"
                            : "border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] text-[var(--bw-ink)]"
                        )}
                      >
                        {PRESET_COLORS[key].color && (
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: PRESET_COLORS[key].color }}
                          />
                        )}
                        {PRESET_COLORS[key].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <label className="space-y-1">
                    <span className="bw-section-hd block">Custom line color</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settings.lineColor || "#0f5499"}
                        onChange={(e) => patch({ lineColor: e.target.value, preset: "theme" })}
                        className="h-8 w-10 cursor-pointer rounded border border-[var(--bw-border)]"
                      />
                      {settings.lineColor && (
                        <Button variant="ghost" size="xs" onClick={() => patch({ lineColor: "", preset: "theme" })}>
                          Use theme
                        </Button>
                      )}
                    </div>
                  </label>

                  <label className="space-y-1">
                    <span className="bw-section-hd flex justify-between">
                      <span>Line width</span>
                      <span className="bw-num">{settings.lineWidth}px</span>
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={4}
                      step={1}
                      value={settings.lineWidth}
                      onChange={(e) => patch({ lineWidth: Number(e.target.value) as 1 | 2 | 3 | 4 })}
                      className="w-full accent-[var(--bw-accent)]"
                    />
                  </label>
                </div>

                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.showPoints}
                    onChange={(e) => patch({ showPoints: e.target.checked })}
                  />
                  <span>Show observation point markers on line/area charts</span>
                </label>
              </>
            )}

            {tab === "axes" && (
              <>
                <div className="space-y-1.5">
                  <div className="bw-section-hd">Value axis side</div>
                  <SegmentedControl
                    ariaLabel="Value axis side"
                    value={settings.axisSide}
                    onChange={(axisSide) => patch({ axisSide })}
                    options={[
                      { value: "right", label: "Right" },
                      { value: "left", label: "Left" },
                    ]}
                  />
                </div>

                <label className="block space-y-1">
                  <span className="bw-section-hd flex justify-between">
                    <span>Axis label font size</span>
                    <span className="bw-num">{settings.fontSize}px</span>
                  </span>
                  <input
                    type="range"
                    min={9}
                    max={14}
                    step={1}
                    value={settings.fontSize}
                    onChange={(e) => patch({ fontSize: Number(e.target.value) })}
                    className="w-full accent-[var(--bw-accent)]"
                  />
                </label>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settings.showHorzGrid}
                      onChange={(e) => patch({ showHorzGrid: e.target.checked })}
                    />
                    Horizontal gridlines
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settings.showVertGrid}
                      onChange={(e) => patch({ showVertGrid: e.target.checked })}
                    />
                    Vertical gridlines
                  </label>
                </div>
              </>
            )}

            {tab === "stats" && (
              <>
                <label className="flex cursor-pointer items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={settings.showStatsBar}
                    onChange={(e) => patch({ showStatsBar: e.target.checked })}
                  />
                  Show dynamic window statistics bar above chart
                </label>

                <div className="grid grid-cols-2 gap-2.5 border-t border-[var(--bw-border)] pt-3">
                  {(
                    [
                      ["statHigh", "Window High"],
                      ["statLow", "Window Low"],
                      ["statAvg", "Window Average"],
                      ["statRange", "Window Range (High − Low)"],
                      ["statCount", "Observation Count"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={!settings.showStatsBar}
                        checked={settings[key]}
                        onChange={(e) => patch({ [key]: e.target.checked })}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </>
            )}

            {tab === "tooltip" && (
              <div className="space-y-2.5">
                <div className="bw-section-hd">Crosshair readout fields</div>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.tooltipDate}
                    onChange={(e) => patch({ tooltipDate: e.target.checked })}
                  />
                  Show observation date
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.tooltipValue}
                    onChange={(e) => patch({ tooltipValue: e.target.checked })}
                  />
                  Show observation value / % change
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={settings.tooltipPrevChange}
                    onChange={(e) => patch({ tooltipPrevChange: e.target.checked })}
                  />
                  Show change vs previous observation
                </label>
              </div>
            )}

            {tab === "controls" && (
              <>
                <div className="flex flex-wrap gap-4">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settings.allowZoom}
                      onChange={(e) => patch({ allowZoom: e.target.checked })}
                    />
                    Enable mouse-wheel &amp; pinch zoom
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settings.allowPan}
                      onChange={(e) => patch({ allowPan: e.target.checked })}
                    />
                    Enable drag-to-pan
                  </label>
                </div>

                <label className="block space-y-1 pt-2">
                  <span className="bw-section-hd flex justify-between">
                    <span>Chart height</span>
                    <span className="bw-num">{settings.chartHeight}px</span>
                  </span>
                  <input
                    type="range"
                    min={260}
                    max={600}
                    step={20}
                    value={settings.chartHeight}
                    onChange={(e) => patch({ chartHeight: Number(e.target.value) })}
                    className="w-full accent-[var(--bw-accent)]"
                  />
                </label>
              </>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-[var(--bw-border)] pt-3">
            <Button variant="outline" size="xs" onClick={reset}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset defaults
            </Button>
            <Button variant="primary" size="sm" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
