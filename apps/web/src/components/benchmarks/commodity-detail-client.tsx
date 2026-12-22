"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart2,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  Info,
  Plus,
  Search,
  Star,
  X,
} from "lucide-react";
import {
  api,
  type CommodityDetail,
  type CommoditySummary,
} from "@benchmarkwatcher/api-client";
import {
  Badge,
  Button,
  Card,
  DeltaBadge,
  Input,
  SegmentedControl,
  formatInteger,
  formatPrice,
  formatSignedDelta,
  usePreferences,
} from "@benchmarkwatcher/ui";
import { PriceChart, type OverlaySeries } from "@/components/charts/price-chart";
import { VisualExplorer } from "@/components/charts/visual-explorer";
import {
  ChartSettingsDialog,
  DEFAULT_CHART_SETTINGS,
  loadChartSettings,
  type ChartSettings,
} from "@/components/charts/chart-settings-dialog";
import { QuickVisualsDialog } from "@/components/charts/quick-visuals-dialog";

const COMPARE_COLORS = ["#990f3d", "#0d7680", "#d97706"];

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function CommodityDetailClient({
  commodity,
  allCommodities,
}: {
  commodity: CommodityDetail;
  allCommodities: CommoditySummary[];
}) {
  const { isWatched, toggleWatchlist, addBenchmarksToResearch } = usePreferences();
  const [comparePeriod, setComparePeriod] = React.useState<"prev" | "30" | "1y">("prev");
  const [overlays, setOverlays] = React.useState<OverlaySeries[]>([]);
  const [loadingOverlay, setLoadingOverlay] = React.useState(false);
  const [compareMenuOpen, setCompareMenuOpen] = React.useState(false);
  const [compareSearch, setCompareSearch] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const [deltaTooltipOpen, setDeltaTooltipOpen] = React.useState(false);
  const [chartSettings, setChartSettings] = React.useState<ChartSettings>(DEFAULT_CHART_SETTINGS);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [quickVisualOpen, setQuickVisualOpen] = React.useState(false);
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    setChartSettings(loadChartSettings());
    try {
      const savedPeriod = localStorage.getItem("bw-change-period");
      if (savedPeriod === "prev" || savedPeriod === "30" || savedPeriod === "1y") {
        setComparePeriod(savedPeriod);
      }
    } catch {}
  }, []);

  // Keyboard shortcut: press S to open Chart Settings modal
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isEditableTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        setSettingsOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function updateComparePeriod(next: "prev" | "30" | "1y") {
    setComparePeriod(next);
    try {
      localStorage.setItem("bw-change-period", next);
    } catch {}
  }

  function handleCopyPrice() {
    if (commodity.price == null) return;
    const text = `${formatPrice(commodity.price, 2)} ${commodity.currency}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const stats = commodity.derived_stats;

  const activeDelta = React.useMemo(() => {
    const hist = commodity.history;
    if (comparePeriod === "30") {
      const basePt = hist.length > 30 ? hist[hist.length - 31] : hist[0];
      return {
        label: "vs ~30 observations prior",
        abs: stats.abs_change_30_obs,
        pct: stats.pct_change_30_obs,
        baseDate: basePt?.date,
        basePrice: basePt?.price,
      };
    }
    if (comparePeriod === "1y") {
      const offset = commodity.frequency === "daily" ? 252 : 12;
      const basePt = hist.length > offset ? hist[hist.length - 1 - offset] : hist[0];
      return {
        label: "vs ~1 year prior",
        abs: stats.abs_change_1y_obs,
        pct: stats.pct_change_1y_obs,
        baseDate: basePt?.date,
        basePrice: basePt?.price,
      };
    }
    return {
      label: "vs previous observation",
      abs: stats.abs_change_1_obs ?? commodity.change,
      pct: stats.pct_change_1_obs ?? commodity.change_percent,
      baseDate: commodity.prev_date,
      basePrice: commodity.prev_price,
    };
  }, [comparePeriod, stats, commodity]);

  async function handleAddOverlay(targetId: string) {
    if (!targetId || overlays.some((o) => o.id === targetId) || overlays.length >= 3) return;
    setLoadingOverlay(true);
    try {
      const resp = await api.commodityDetail(targetId);
      const item = resp.data;
      setOverlays((prev) => [
        ...prev,
        {
          id: item.id,
          name: item.name,
          color: COMPARE_COLORS[prev.length % COMPARE_COLORS.length],
          history: item.history,
        },
      ]);
      setCompareSearch("");
    } finally {
      setLoadingOverlay(false);
    }
  }

  function removeOverlay(id: string) {
    setOverlays((prev) => prev.filter((o) => o.id !== id));
  }

  const compareChoices = React.useMemo(() => {
    const q = compareSearch.trim().toLowerCase();
    return allCommodities
      .filter((c) => c.id !== commodity.id && !overlays.some((o) => o.id === c.id))
      .filter((c) => !q || `${c.name} ${c.category} ${c.id}`.toLowerCase().includes(q));
  }, [allCommodities, commodity.id, overlays, compareSearch]);

  return (
    <div className="mx-auto max-w-[1320px] space-y-6">
      {/* Breadcrumb & actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--bw-ink-muted)]">
        <div className="flex items-center gap-1.5">
          <Link href="/" className="hover:text-[var(--bw-accent)] hover:underline">
            ← Benchmarks
          </Link>
          <span>/</span>
          <Link
            href={`/?category=${encodeURIComponent(commodity.category)}#benchmarks`}
            className="capitalize hover:text-[var(--bw-accent)] hover:underline"
          >
            {commodity.category}
          </Link>
          <span>/</span>
          <span className="font-medium text-[var(--bw-ink)]">{commodity.name}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="outline" size="xs" onClick={() => toggleWatchlist(commodity.id)}>
            <Star
              className="h-3.5 w-3.5"
              fill={isWatched(commodity.id) ? "currentColor" : "none"}
              style={isWatched(commodity.id) ? { color: "var(--bw-accent)" } : undefined}
            />
            {isWatched(commodity.id) ? "Watching" : "Watch"}
          </Button>
          <Button
            variant="outline"
            size="xs"
            onClick={() => {
              addBenchmarksToResearch([
                {
                  id: commodity.id,
                  name: commodity.name,
                  price: commodity.price,
                  currency: commodity.currency,
                  unit: commodity.unit,
                  date: commodity.date,
                },
              ]);
              setSavedNotice("Saved to local research notes.");
              setTimeout(() => setSavedNotice(null), 3000);
            }}
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            Add to research
          </Button>
          <Button variant="outline" size="xs" onClick={() => setQuickVisualOpen(true)}>
            <BarChart2 className="h-3.5 w-3.5" />
            Quick visual
          </Button>
          <a href={`/api/v2/commodities/${encodeURIComponent(commodity.id)}/export.csv`}>
            <Button variant="outline" size="xs">
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
          </a>
        </div>
      </div>

      {savedNotice && (
        <div className="bw-popover-in rounded-lg border border-[var(--bw-border)] bg-[var(--bw-accent-soft)] px-3.5 py-2 text-xs font-medium text-[var(--bw-accent)]">
          {savedNotice}
        </div>
      )}

      {/* Main split: Latest Observation Card + Interactive Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <Card className="space-y-4 p-5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge className="capitalize">{commodity.category}</Badge>
                <Badge className="capitalize">{commodity.frequency}</Badge>
              </div>
              <h1 className="font-serif text-2xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-3xl">
                {commodity.name}
              </h1>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <div className="bw-num text-3xl font-semibold tracking-tight text-[var(--bw-ink)]">
                  {formatPrice(commodity.price, 2)}
                  <span className="ml-2 text-sm font-normal text-[var(--bw-ink-muted)]">
                    {commodity.currency} / {commodity.unit || "unit"}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Copy latest value"
                  title={copied ? "Copied!" : "Copy latest value"}
                  onClick={handleCopyPrice}
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[var(--bw-delta-up)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[var(--bw-ink-muted)]" />
                  )}
                </Button>
              </div>

              <div className="relative flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeltaTooltipOpen((v) => !v)}
                  className="inline-flex items-center gap-1 cursor-pointer"
                  aria-expanded={deltaTooltipOpen}
                  title="Click to inspect comparison breakdown"
                >
                  <DeltaBadge percent={activeDelta.pct} />
                  <Info className="h-3 w-3 text-[var(--bw-ink-subtle)]" />
                </button>
                <span className="bw-num text-xs text-[var(--bw-ink-muted)]">
                  {formatSignedDelta(activeDelta.abs, 2)} {commodity.currency}
                </span>

                {deltaTooltipOpen && (
                  <div className="bw-popover-in absolute left-0 top-7 z-20 w-64 rounded-lg border border-[var(--bw-border-strong)] bg-[var(--bw-surface-elevated)] p-3 text-[11px] shadow-xl">
                    <div className="bw-section-hd mb-1.5">Observation comparison</div>
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-[var(--bw-ink-muted)]">Latest ({commodity.date || "—"})</span>
                        <span className="bw-num font-semibold text-[var(--bw-ink)]">
                          {formatPrice(commodity.price, 2)} {commodity.currency}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--bw-ink-muted)]">Baseline ({activeDelta.baseDate || "—"})</span>
                        <span className="bw-num text-[var(--bw-ink)]">
                          {formatPrice(activeDelta.basePrice, 2)} {commodity.currency}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-[var(--bw-border)] pt-1">
                        <span className="text-[var(--bw-ink-muted)]">Delta</span>
                        <span className="bw-num font-medium text-[var(--bw-ink)]">
                          {formatSignedDelta(activeDelta.abs, 2)} {commodity.currency}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <p className="text-xs text-[var(--bw-ink-muted)]">
                <span>{activeDelta.label}</span>
                <span aria-hidden="true"> · </span>
                <span className="bw-date">
                  As of <strong className="text-[var(--bw-ink)]">{commodity.date || "—"}</strong>
                </span>
              </p>
            </div>

            {/* Animated comparison window switch */}
            <SegmentedControl
              ariaLabel="Change comparison window"
              value={comparePeriod}
              onChange={updateComparePeriod}
              className="w-full"
              options={[
                { value: "prev", label: "Prev obs" },
                { value: "30", label: "~30 obs" },
                { value: "1y", label: "~1 year" },
              ]}
            />

            {/* Full-history descriptive statistics */}
            <dl className="grid grid-cols-2 gap-2.5 border-t border-[var(--bw-border)] pt-4 text-xs">
              <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5">
                <dt className="bw-section-hd">History high</dt>
                <dd className="bw-num mt-0.5 font-semibold text-[var(--bw-ink)]">
                  {formatPrice(stats.high, 2)}
                </dd>
              </div>
              <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5">
                <dt className="bw-section-hd">History low</dt>
                <dd className="bw-num mt-0.5 font-semibold text-[var(--bw-ink)]">
                  {formatPrice(stats.low, 2)}
                </dd>
              </div>
              <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5">
                <dt className="bw-section-hd">Mean</dt>
                <dd className="bw-num mt-0.5 font-semibold text-[var(--bw-ink)]">
                  {formatPrice(stats.average, 2)}
                </dd>
              </div>
              <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5">
                <dt className="bw-section-hd">Observations</dt>
                <dd className="bw-num mt-0.5 font-semibold text-[var(--bw-ink)]">
                  {formatInteger(stats.observation_count)}
                </dd>
              </div>
            </dl>

            {/* Source Attribution & Lineage */}
            <div className="space-y-2 border-t border-[var(--bw-border)] pt-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="bw-section-hd">Source &amp; lineage</span>
                {commodity.source_url && (
                  <a
                    href={commodity.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--bw-accent)] hover:underline"
                  >
                    Publisher
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <ol className="space-y-1.5">
                {commodity.source_steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2.5 py-2"
                  >
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--bw-accent)]">
                      {step.stage}
                    </div>
                    <div className="font-medium text-[var(--bw-ink)]">{step.label}</div>
                    <div className="truncate text-[11px] text-[var(--bw-ink-muted)]">{step.detail}</div>
                  </li>
                ))}
              </ol>
            </div>
          </Card>
        </div>

        {/* Interactive Chart & Searchable Compare Popover */}
        <div className="space-y-4 lg:col-span-8">
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--bw-border)] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bw-section-hd">Compare overlay</span>
                {overlays.map((ov) => (
                  <span
                    key={ov.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2.5 py-0.5 text-xs font-medium"
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: ov.color }}
                    />
                    {ov.name}
                    <button
                      type="button"
                      aria-label={`Remove ${ov.name} overlay`}
                      onClick={() => removeOverlay(ov.id)}
                      className="text-[var(--bw-ink-muted)] hover:text-[#990f3d] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              {overlays.length < 3 && (
                <div className="relative">
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={loadingOverlay}
                    onClick={() => setCompareMenuOpen((v) => !v)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {loadingOverlay ? "Loading…" : "Compare series"}
                  </Button>
                  {compareMenuOpen && (
                    <div className="bw-popover-in absolute right-0 top-8 z-30 w-72 space-y-2 rounded-lg border border-[var(--bw-border-strong)] bg-[var(--bw-surface-elevated)] p-2.5 shadow-xl">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-[var(--bw-ink-subtle)]" />
                        <Input
                          value={compareSearch}
                          onChange={(e) => setCompareSearch(e.target.value)}
                          placeholder="Search benchmarks to overlay…"
                          className="h-7 pl-7 text-xs"
                          autoFocus
                        />
                      </div>
                      <div className="max-h-56 space-y-0.5 overflow-y-auto text-xs">
                        {compareChoices.slice(0, 25).map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setCompareMenuOpen(false);
                              void handleAddOverlay(c.id);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left hover:bg-[var(--bw-surface-muted)] cursor-pointer"
                          >
                            <span className="truncate font-medium text-[var(--bw-ink)]">{c.name}</span>
                            <span className="text-[10.5px] capitalize text-[var(--bw-ink-muted)]">{c.category}</span>
                          </button>
                        ))}
                        {compareChoices.length === 0 && (
                          <p className="py-4 text-center text-[11px] text-[var(--bw-ink-muted)]">
                            No matching benchmarks.
                          </p>
                        )}
                      </div>
                      <div className="flex justify-end border-t border-[var(--bw-border)] pt-1.5">
                        <Button variant="ghost" size="xs" onClick={() => setCompareMenuOpen(false)}>
                          Done
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <PriceChart
              title={commodity.name}
              unit={commodity.unit}
              currency={commodity.currency}
              history={commodity.history}
              overlays={overlays}
              settings={chartSettings}
              onOpenSettings={() => setSettingsOpen(true)}
              fullCsvUrl={`/api/v2/commodities/${encodeURIComponent(commodity.id)}/export.csv`}
            />
          </Card>

          <VisualExplorer
            commodityId={commodity.id}
            currency={commodity.currency}
            unit={commodity.unit}
            distribution={commodity.distribution}
            monthlySummary={commodity.monthly_summary}
            history={commodity.history}
            onOpenQuickVisual={() => setQuickVisualOpen(true)}
          />
        </div>
      </div>

      <ChartSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={chartSettings}
        onChange={setChartSettings}
      />

      <QuickVisualsDialog
        open={quickVisualOpen}
        onOpenChange={setQuickVisualOpen}
        items={[commodity]}
      />
    </div>
  );
}
