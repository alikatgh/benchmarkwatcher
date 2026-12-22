"use client";

import * as React from "react";
import { Check, LayoutGrid, Moon, Rows3, Rows4, Sparkles, Sun, Table2 } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  MARKET_PALETTES,
  SegmentedControl,
  Separator,
  THEMES,
  cn,
  usePreferences,
} from "@benchmarkwatcher/ui";

export function DisplaySettingsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    theme,
    market,
    layout,
    density,
    reducedMotion,
    setTheme,
    setMarket,
    setLayout,
    setDensity,
    setReducedMotion,
  } = usePreferences();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="display-settings-modal"
        title="Display settings"
        description="Configure appearance, historical-change color conventions, row density, and motion preferences."
        className="w-[min(580px,calc(100vw-2rem))]"
      >
        <div className="space-y-5">
          <section aria-labelledby="settings-appearance-label">
            <h3 id="settings-appearance-label" className="bw-section-hd mb-2.5">
              Appearance
            </h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {THEMES.map((item) => {
                const active = theme === item.id;
                const isGradient = item.previewBg.startsWith("linear-gradient");
                return (
                  <button
                    key={item.id}
                    id={`theme-option-${item.id}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(item.id)}
                    className={cn(
                      "bw-pressable flex flex-col rounded-lg border p-2 text-left cursor-pointer",
                      active
                        ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] ring-1 ring-[var(--bw-accent)]"
                        : "border-[var(--bw-border)] bg-[var(--bw-surface)] hover:border-[var(--bw-border-strong)]"
                    )}
                  >
                    <div
                      className="mb-2 flex h-10 gap-1.5 overflow-hidden rounded border border-black/15 p-1.5"
                      style={{
                        background: isGradient ? item.previewBg : undefined,
                        backgroundColor: isGradient ? undefined : item.previewBg,
                        color: item.previewInk,
                      }}
                      aria-hidden="true"
                    >
                      <span className="w-2.5 rounded-xs opacity-25" style={{ backgroundColor: "currentColor" }} />
                      <span className="flex flex-1 flex-col justify-center gap-1">
                        <span className="h-1.5 w-3/5 rounded-xs" style={{ backgroundColor: item.previewAccent }} />
                        <span className="h-1 w-full rounded-xs opacity-30" style={{ backgroundColor: "currentColor" }} />
                        <span className="h-1 w-4/5 rounded-xs opacity-25" style={{ backgroundColor: "currentColor" }} />
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-medium text-[var(--bw-ink)]">
                      <span>{item.label}</span>
                      {active && <Check className="h-3.5 w-3.5 text-[var(--bw-accent)]" />}
                    </div>
                    <span className="text-[10.5px] text-[var(--bw-ink-muted)]">{item.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <Separator />

          <section aria-labelledby="settings-palette-label">
            <h3 id="settings-palette-label" className="bw-section-hd mb-1">
              Historical change colors
            </h3>
            <p className="mb-2.5 text-xs text-[var(--bw-ink-muted)]">
              Choose how period-over-period increases and decreases are styled.
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {MARKET_PALETTES.map((item) => {
                const active = market === item.id;
                return (
                  <button
                    key={item.id}
                    id={`palette-option-${item.id}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMarket(item.id)}
                    className={cn(
                      "bw-pressable flex flex-col gap-0.5 rounded-lg border px-2.5 py-2 text-left cursor-pointer",
                      active
                        ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] ring-1 ring-[var(--bw-accent)]"
                        : "border-[var(--bw-border)] bg-[var(--bw-surface)] hover:border-[var(--bw-border-strong)]"
                    )}
                  >
                    <span className="text-xs font-medium text-[var(--bw-ink)]">{item.label}</span>
                    <span className="text-[11px] text-[var(--bw-ink-muted)]">{item.detail}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <Separator />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section aria-labelledby="settings-layout-label">
              <h3 id="settings-layout-label" className="bw-section-hd mb-2">
                Default benchmark view
              </h3>
              <SegmentedControl
                ariaLabel="Default benchmark view"
                size="sm"
                value={layout}
                onChange={setLayout}
                className="w-full"
                options={[
                  {
                    value: "table",
                    label: (
                      <>
                        <Table2 className="h-3.5 w-3.5" />
                        Table
                      </>
                    ),
                  },
                  {
                    value: "cards",
                    label: (
                      <>
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Cards
                      </>
                    ),
                  },
                ]}
              />
            </section>

            <section aria-labelledby="settings-density-label">
              <h3 id="settings-density-label" className="bw-section-hd mb-2">
                Table row density
              </h3>
              <SegmentedControl
                ariaLabel="Table row density"
                size="sm"
                value={density}
                onChange={setDensity}
                className="w-full"
                options={[
                  {
                    value: "comfortable",
                    label: (
                      <>
                        <Rows3 className="h-3.5 w-3.5" />
                        Comfortable
                      </>
                    ),
                  },
                  {
                    value: "compact",
                    label: (
                      <>
                        <Rows4 className="h-3.5 w-3.5" />
                        Compact
                      </>
                    ),
                  },
                ]}
              />
            </section>
          </div>

          <Separator />

          <section aria-labelledby="settings-motion-label" className="flex items-center justify-between gap-4">
            <div>
              <h3 id="settings-motion-label" className="flex items-center gap-1.5 text-xs font-semibold text-[var(--bw-ink)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--bw-accent)]" />
                Reduce motion
              </h3>
              <p className="mt-0.5 text-[11px] text-[var(--bw-ink-muted)]">
                Minimize panel transitions, drawer slides, and animated indicators. Also respects OS setting.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reducedMotion}
              aria-label="Reduce motion"
              onClick={() => setReducedMotion(!reducedMotion)}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer",
                reducedMotion
                  ? "border-[var(--bw-accent)] bg-[var(--bw-accent)]"
                  : "border-[var(--bw-border-strong)] bg-[var(--bw-surface-muted)]"
              )}
            >
              <span
                className={cn(
                  "inline-block h-4 w-4 rounded-full bg-[var(--bw-surface-elevated)] shadow-xs transition-transform duration-150",
                  reducedMotion ? "translate-x-5" : "translate-x-0.5"
                )}
              />
            </button>
          </section>

          <div className="flex items-center justify-between border-t border-[var(--bw-border)] pt-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--bw-ink-muted)]">
              <Sun className="h-3.5 w-3.5" />
              <Moon className="h-3.5 w-3.5" />
              Saved locally in this browser
            </span>
            <Button variant="primary" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
