"use client";

import * as React from "react";
import { Check, LayoutGrid, Moon, Sun, Table2 } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  MARKET_PALETTES,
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
  const { theme, market, layout, setTheme, setMarket, setLayout } = usePreferences();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="display-settings-modal"
        title="Display settings"
        description="Configure appearance, historical-change color conventions, and default table layout."
      >
        <div className="space-y-5">
          <section aria-labelledby="settings-appearance-label">
            <h3
              id="settings-appearance-label"
              className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]"
            >
              Appearance
            </h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {THEMES.map((item) => {
                const active = theme === item.id;
                return (
                  <button
                    key={item.id}
                    id={`theme-option-${item.id}`}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(item.id)}
                    className={cn(
                      "flex flex-col rounded-lg border p-2 text-left transition-colors cursor-pointer",
                      active
                        ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] ring-1 ring-[var(--bw-accent)]"
                        : "border-[var(--bw-border)] bg-[var(--bw-surface)] hover:border-[var(--bw-border-strong)]"
                    )}
                  >
                    <div
                      className="mb-2 flex h-11 gap-1.5 overflow-hidden rounded border border-black/10 p-1.5"
                      style={{ backgroundColor: item.previewBg, color: item.previewInk }}
                      aria-hidden="true"
                    >
                      <span className="w-3 rounded-xs opacity-20" style={{ backgroundColor: "currentColor" }} />
                      <span className="flex flex-1 flex-col justify-center gap-1">
                        <span className="h-1.5 w-3/5 rounded-xs opacity-80" style={{ backgroundColor: "currentColor" }} />
                        <span className="h-1 w-full rounded-xs opacity-25" style={{ backgroundColor: "currentColor" }} />
                        <span className="h-1 w-4/5 rounded-xs opacity-25" style={{ backgroundColor: "currentColor" }} />
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-medium text-[var(--bw-ink)]">
                      <span>{item.label}</span>
                      {active && <Check className="h-3.5 w-3.5 text-[var(--bw-accent)]" />}
                    </div>
                    <span className="text-[11px] text-[var(--bw-ink-muted)]">{item.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <Separator />

          <section aria-labelledby="settings-palette-label">
            <h3
              id="settings-palette-label"
              className="mb-1 text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]"
            >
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
                      "flex flex-col gap-0.5 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer",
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

          <section aria-labelledby="settings-layout-label">
            <h3
              id="settings-layout-label"
              className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]"
            >
              Default benchmark view
            </h3>
            <div className="flex gap-2">
              <Button
                variant={layout === "table" ? "primary" : "outline"}
                onClick={() => setLayout("table")}
              >
                <Table2 className="h-3.5 w-3.5" />
                Table
              </Button>
              <Button
                variant={layout === "cards" ? "primary" : "outline"}
                onClick={() => setLayout("cards")}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </Button>
            </div>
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
