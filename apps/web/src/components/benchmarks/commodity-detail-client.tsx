"use client";

import * as React from "react";
import Link from "next/link";
import { Download, ExternalLink, Plus, Star, X } from "lucide-react";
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
  formatInteger,
  formatPrice,
  formatSignedDelta,
  usePreferences,
} from "@benchmarkwatcher/ui";
import { PriceChart, type OverlaySeries } from "@/components/charts/price-chart";
import { VisualExplorer } from "@/components/charts/visual-explorer";

const COMPARE_COLORS = ["#990f3d", "#0d7680", "#d97706"];

export function CommodityDetailClient({
  commodity,
  allCommodities,
}: {
  commodity: CommodityDetail;
  allCommodities: CommoditySummary[];
}) {
  const { isWatched, toggleWatchlist } = usePreferences();
  const [comparePeriod, setComparePeriod] = React.useState<"prev" | "30" | "1y">("prev");
  const [overlays, setOverlays] = React.useState<OverlaySeries[]>([]);
  const [loadingOverlay, setLoadingOverlay] = React.useState(false);

  const stats = commodity.derived_stats;

  const activeDelta = React.useMemo(() => {
    if (comparePeriod === "30") {
      return {
        label: "vs ~30 observations prior",
        abs: stats.abs_change_30_obs,
        pct: stats.pct_change_30_obs,
      };
    }
    if (comparePeriod === "1y") {
      return {
        label: "vs ~1 year prior",
        abs: stats.abs_change_1y_obs,
        pct: stats.pct_change_1y_obs,
      };
    }
    return {
      label: "vs previous observation",
      abs: stats.abs_change_1_obs ?? commodity.change,
      pct: stats.pct_change_1_obs ?? commodity.change_percent,
    };
  }, [comparePeriod, stats, commodity.change, commodity.change_percent]);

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
    } finally {
      setLoadingOverlay(false);
    }
  }

  function removeOverlay(id: string) {
    setOverlays((prev) => prev.filter((o) => o.id !== id));
  }

  const compareChoices = allCommodities.filter(
    (c) => c.id !== commodity.id && !overlays.some((o) => o.id === c.id)
  );

  return (
    <div className="mx-auto max-w-[1320px] space-y-6">
      {/* Breadcrumb & actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--bw-ink-muted)]">
        <div className="flex items-center gap-1.5">
          <Link href="/" className="hover:text-[var(--bw-accent)] hover:underline">
            Benchmarks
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

        <div className="flex items-center gap-2">
          <Button variant="outline" size="xs" onClick={() => toggleWatchlist(commodity.id)}>
            <Star
              className="h-3.5 w-3.5"
              fill={isWatched(commodity.id) ? "currentColor" : "none"}
              style={isWatched(commodity.id) ? { color: "var(--bw-accent)" } : undefined}
            />
            {isWatched(commodity.id) ? "Watched" : "Watch"}
          </Button>
          <a href={`/api/v2/commodities/${encodeURIComponent(commodity.id)}/export.csv`}>
            <Button variant="outline" size="xs">
              <Download className="h-3.5 w-3.5" />
              Download CSV
            </Button>
          </a>
        </div>
      </div>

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
              <div className="bw-num text-3xl font-semibold tracking-tight text-[var(--bw-ink)]">
                {formatPrice(commodity.price, 2)}
                <span className="ml-2 text-sm font-normal text-[var(--bw-ink-muted)]">
                  {commodity.currency} / {commodity.unit || "unit"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <DeltaBadge percent={activeDelta.pct} />
                <span className="bw-num text-xs text-[var(--bw-ink-muted)]">
                  {formatSignedDelta(activeDelta.abs, 2)} {commodity.currency}
                </span>
              </div>

              {/* Fixed mid-date wrapping bug: explicit nowrap on ISO observation date */}
              <p className="text-xs text-[var(--bw-ink-muted)]">
                <span>{activeDelta.label}</span>
                <span aria-hidden="true"> · </span>
                <span className="bw-date">
                  As of <strong className="font-mono text-[var(--bw-ink)]">{commodity.date || "—"}</strong>
                </span>
              </p>
            </div>

            {/* Comparison window toggles */}
            <div className="flex items-center gap-1 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-0.5">
              {(
                [
                  ["prev", "Prev obs"],
                  ["30", "~30 obs"],
                  ["1y", "~1 year"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setComparePeriod(key)}
                  className={`flex-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
                    comparePeriod === key
                      ? "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                      : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Descriptive statistics */}
            <dl className="grid grid-cols-2 gap-2.5 border-t border-[var(--bw-border)] pt-4 text-xs">
              <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5">
                <dt className="text-[11px] text-[var(--bw-ink-muted)]">History high</dt>
                <dd className="bw-num mt-0.5 font-semibold text-[var(--bw-ink)]">
                  {formatPrice(stats.high, 2)}
                </dd>
              </div>
              <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5">
                <dt className="text-[11px] text-[var(--bw-ink-muted)]">History low</dt>
                <dd className="bw-num mt-0.5 font-semibold text-[var(--bw-ink)]">
                  {formatPrice(stats.low, 2)}
                </dd>
              </div>
              <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5">
                <dt className="text-[11px] text-[var(--bw-ink-muted)]">Mean</dt>
                <dd className="bw-num mt-0.5 font-semibold text-[var(--bw-ink)]">
                  {formatPrice(stats.average, 2)}
                </dd>
              </div>
              <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5">
                <dt className="text-[11px] text-[var(--bw-ink-muted)]">Observations</dt>
                <dd className="bw-num mt-0.5 font-semibold text-[var(--bw-ink)]">
                  {formatInteger(stats.observation_count)}
                </dd>
              </div>
            </dl>

            {/* Source Attribution & Lineage */}
            <div className="space-y-2 border-t border-[var(--bw-border)] pt-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--bw-ink)]">Source &amp; lineage</span>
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
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--bw-accent)]">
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

        {/* Interactive Chart & Compare controls */}
        <div className="space-y-4 lg:col-span-8">
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--bw-border)] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                  Compare overlay
                </span>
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

              {overlays.length < 3 && compareChoices.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <Plus className="h-3.5 w-3.5 text-[var(--bw-ink-muted)]" />
                  <select
                    aria-label="Add comparison benchmark"
                    disabled={loadingOverlay}
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        void handleAddOverlay(e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="h-7 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2 text-xs text-[var(--bw-ink)]"
                  >
                    <option value="">Add series to compare…</option>
                    {compareChoices.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.category})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <PriceChart
              title={commodity.name}
              unit={commodity.unit}
              currency={commodity.currency}
              history={commodity.history}
              overlays={overlays}
              height={400}
            />
          </Card>

          <VisualExplorer
            commodityId={commodity.id}
            currency={commodity.currency}
            unit={commodity.unit}
            distribution={commodity.distribution}
            monthlySummary={commodity.monthly_summary}
            history={commodity.history}
          />
        </div>
      </div>
    </div>
  );
}
