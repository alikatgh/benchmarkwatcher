"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bookmark,
  Building2,
  Columns3,
  Database,
  Download,
  Globe,
  LayoutGrid,
  Plus,
  Search,
  Star,
  Table2,
  X,
} from "lucide-react";
import {
  api,
  type CommoditiesListResponse,
  type CommoditySummary,
  type OverviewResponse,
} from "@benchmarkwatcher/api-client";
import {
  Badge,
  Button,
  Card,
  DeltaBadge,
  Input,
  cn,
  formatInteger,
  formatPrice,
  formatSignedDelta,
  usePreferences,
} from "@benchmarkwatcher/ui";
import { Sparkline } from "@/components/charts/sparkline";

const columnHelper = createColumnHelper<CommoditySummary>();
const RANGES = ["1W", "1M", "3M", "6M", "1Y", "ALL"] as const;

interface SavedView {
  id: string;
  name: string;
  category: string;
  query: string;
  watchlistOnly: boolean;
}

export function BenchmarksWorkspace({
  initialOverview,
  initialCommodities,
}: {
  initialOverview: OverviewResponse;
  initialCommodities: CommoditiesListResponse;
}) {
  const searchParams = useSearchParams();
  const { layout, setLayout, watchlist, toggleWatchlist, isWatched } = usePreferences();

  const [range, setRange] = React.useState<string>("1Y");
  const [category, setCategory] = React.useState<string>(searchParams.get("category") || "all");
  const [query, setQuery] = React.useState<string>("");
  const [watchlistOnly, setWatchlistOnly] = React.useState<boolean>(
    searchParams.get("view") === "watchlist"
  );
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "name", desc: false }]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [columnsMenuOpen, setColumnsMenuOpen] = React.useState(false);
  const [savedViews, setSavedViews] = React.useState<SavedView[]>([]);
  const [newViewOpen, setNewViewOpen] = React.useState(false);
  const [newViewName, setNewViewName] = React.useState("");

  React.useEffect(() => {
    const paramCat = searchParams.get("category");
    const paramView = searchParams.get("view");
    if (paramCat) {
      setCategory(paramCat);
      setWatchlistOnly(false);
    }
    if (paramView === "watchlist") {
      setWatchlistOnly(true);
    }
  }, [searchParams]);

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem("bw-saved-views");
      if (stored) setSavedViews(JSON.parse(stored));
    } catch {}
  }, []);

  const { data: commoditiesResp, isFetching } = useQuery({
    queryKey: ["commodities", range],
    queryFn: () => api.commodities({ range }),
    initialData: range === "1Y" ? initialCommodities : undefined,
  });

  const allItems = commoditiesResp?.data ?? initialCommodities.data;
  const categories = commoditiesResp?.meta.categories ?? initialCommodities.meta.categories;
  const summary = commoditiesResp?.meta.summary ?? initialOverview.market_summary;

  const filteredData = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (watchlistOnly && !watchlist.includes(item.id)) return false;
      if (category !== "all" && item.category.toLowerCase() !== category.toLowerCase()) return false;
      if (!q) return true;
      return `${item.name} ${item.id} ${item.category} ${item.source_name} ${item.unit}`
        .toLowerCase()
        .includes(q);
    });
  }, [allItems, category, query, watchlistOnly, watchlist]);

  const columns = React.useMemo(
    () => [
      columnHelper.display({
        id: "watch",
        header: () => <span className="sr-only">Watch</span>,
        cell: (info) => {
          const id = info.row.original.id;
          const active = isWatched(id);
          return (
            <button
              type="button"
              aria-label={active ? `Remove ${info.row.original.name} from watchlist` : `Add ${info.row.original.name} to watchlist`}
              onClick={() => toggleWatchlist(id)}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-[var(--bw-ink-subtle)] hover:bg-[var(--bw-surface-muted)] hover:text-[var(--bw-accent)] cursor-pointer"
            >
              <Star
                className="h-3.5 w-3.5"
                fill={active ? "currentColor" : "none"}
                style={active ? { color: "var(--bw-accent)" } : undefined}
              />
            </button>
          );
        },
      }),
      columnHelper.accessor("name", {
        header: "Benchmark",
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="min-w-[160px]">
              <Link
                href={`/commodity/${row.id}`}
                className="font-medium text-[var(--bw-ink)] hover:text-[var(--bw-accent)] hover:underline"
              >
                {row.name}
              </Link>
              <div className="text-[11px] text-[var(--bw-ink-muted)]">
                {row.source_name || row.frequency} · {row.unit || row.currency}
              </div>
            </div>
          );
        },
      }),
      columnHelper.accessor("category", {
        header: "Category",
        cell: (info) => <Badge className="capitalize">{info.getValue()}</Badge>,
      }),
      columnHelper.accessor("price", {
        header: "Latest value",
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="bw-num text-right font-semibold text-[var(--bw-ink)] whitespace-nowrap">
              {formatPrice(row.price, 2)}{" "}
              <span className="text-[11px] font-normal text-[var(--bw-ink-muted)]">{row.currency}</span>
            </div>
          );
        },
      }),
      columnHelper.accessor("change", {
        header: `Change (${range})`,
        cell: (info) => (
          <div className="bw-num text-right text-xs text-[var(--bw-ink-muted)] whitespace-nowrap">
            {formatSignedDelta(info.getValue(), 2)}
          </div>
        ),
      }),
      columnHelper.accessor("change_percent", {
        header: `% (${range})`,
        cell: (info) => (
          <div className="flex justify-end">
            <DeltaBadge percent={info.getValue()} />
          </div>
        ),
      }),
      columnHelper.display({
        id: "sparkline",
        header: "History",
        cell: (info) => (
          <div className="flex justify-end">
            <Sparkline
              points={info.row.original.sparkline}
              changePercent={info.row.original.change_percent}
              width={96}
              height={28}
            />
          </div>
        ),
      }),
      columnHelper.accessor("date", {
        header: "As of",
        cell: (info) => (
          <div className="bw-date text-right font-mono text-[11px] text-[var(--bw-ink-muted)]">
            {info.getValue() || "—"}
          </div>
        ),
      }),
    ],
    [isWatched, toggleWatchlist, range]
  );

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting, columnVisibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  function handleCreateView(e: React.FormEvent) {
    e.preventDefault();
    if (!newViewName.trim()) return;
    const nextView: SavedView = {
      id: `view-${Date.now().toString(36)}`,
      name: newViewName.trim(),
      category,
      query,
      watchlistOnly,
    };
    const next = [...savedViews, nextView];
    setSavedViews(next);
    try {
      localStorage.setItem("bw-saved-views", JSON.stringify(next));
    } catch {}
    setNewViewName("");
    setNewViewOpen(false);
  }

  function removeSavedView(id: string) {
    const next = savedViews.filter((v) => v.id !== id);
    setSavedViews(next);
    try {
      localStorage.setItem("bw-saved-views", JSON.stringify(next));
    } catch {}
  }

  function exportFilteredCsv() {
    const safe = (v: unknown) => {
      const s = String(v ?? "");
      return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    };
    const header = ["id", "name", "category", "price", "currency", "unit", "change", "change_percent", "date", "source_name"];
    const lines = [
      header.join(","),
      ...filteredData.map((r) =>
        [
          safe(r.id),
          `"${safe(r.name).replace(/"/g, '""')}"`,
          safe(r.category),
          r.price ?? "",
          safe(r.currency),
          `"${safe(r.unit).replace(/"/g, '""')}"`,
          r.change ?? "",
          r.change_percent ?? "",
          safe(r.date),
          `"${safe(r.source_name).replace(/"/g, '""')}"`,
        ].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `benchmarkwatcher-${category}-${range.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const cov = initialOverview.coverage;

  return (
    <div className="mx-auto max-w-[1320px] space-y-8">
      {/* Editorial Data Library Hero */}
      <section className="space-y-6 border-b border-[var(--bw-border)] pb-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Commodities. Countries. Companies.
            </h1>
            <p className="text-sm leading-relaxed text-[var(--bw-ink-muted)] sm:text-base">
              Public historical benchmark prices, World Bank &amp; FAOSTAT country datasets, and
              source-linked SEC company disclosures—every figure traceable to its publisher and observation date.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3.5 py-2.5">
              <div className="bw-num text-lg font-semibold text-[var(--bw-ink)]">
                {formatInteger(cov.observation_count)}
              </div>
              <div className="text-[11px] text-[var(--bw-ink-muted)]">Saved observations</div>
            </div>
            <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3.5 py-2.5">
              <div className="bw-num text-lg font-semibold text-[var(--bw-ink)]">
                {formatInteger(cov.history_count)}
              </div>
              <div className="text-[11px] text-[var(--bw-ink-muted)]">Library histories</div>
            </div>
            <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3.5 py-2.5">
              <div className="bw-num text-lg font-semibold text-[var(--bw-ink)]">
                {formatInteger(cov.dataset_count)}
              </div>
              <div className="text-[11px] text-[var(--bw-ink-muted)]">Published datasets</div>
            </div>
          </div>
        </div>

        {/* 3 Collection entry cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Card className="flex flex-col justify-between gap-3 p-4 transition-colors hover:border-[var(--bw-border-strong)]">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--bw-accent)]">
                  Commodities
                </span>
                <Badge className="bw-num">{cov.commodity_count} series</Badge>
              </div>
              <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">
                Reference commodity benchmarks
              </h2>
              <p className="text-xs leading-relaxed text-[var(--bw-ink-muted)]">
                Energy, precious and base metals, agriculture, and IMF indices with daily and monthly histories.
              </p>
            </div>
            <a href="#benchmarks" className="text-xs font-medium text-[var(--bw-accent)] hover:underline">
              Jump to benchmarks table ↓
            </a>
          </Card>

          <Card className="flex flex-col justify-between gap-3 p-4 transition-colors hover:border-[var(--bw-border-strong)]">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                  <Database className="h-3.5 w-3.5" />
                  Countries &amp; agriculture
                </span>
                <Badge className="bw-num">{formatInteger(cov.country_histories)} histories</Badge>
              </div>
              <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">
                World Bank &amp; FAOSTAT library
              </h2>
              <p className="text-xs leading-relaxed text-[var(--bw-ink-muted)]">
                Macroeconomic, demographic, crop, land, and emissions histories across economies with exact decimals.
              </p>
            </div>
            <Link href="/data" className="text-xs font-medium text-[var(--bw-accent)] hover:underline">
              Explore country data →
            </Link>
          </Card>

          <Card className="flex flex-col justify-between gap-3 p-4 transition-colors hover:border-[var(--bw-border-strong)]">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                  <Building2 className="h-3.5 w-3.5" />
                  Companies
                </span>
                <Badge className="bw-num">{formatInteger(cov.companies)} issuers</Badge>
              </div>
              <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">
                SEC financial disclosures
              </h2>
              <p className="text-xs leading-relaxed text-[var(--bw-ink-muted)]">
                Public US-GAAP company histories and an account workspace for filing-linked financial analysis.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium">
              <Link href="/companies" className="text-[var(--bw-accent)] hover:underline">
                Browse disclosures →
              </Link>
              <Link href="/workspace" className="text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)] hover:underline">
                Open workspace
              </Link>
            </div>
          </Card>
        </div>

        {/* Direct browse tiles for populated datasets */}
        {cov.datasets.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                Inside the saved library
              </span>
              <Link href="/sources" className="text-[var(--bw-accent)] hover:underline">
                Coverage &amp; reuse terms →
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {cov.datasets.map((ds) => {
                const href =
                  ds.source === "sec"
                    ? "/companies"
                    : `/data?source=${encodeURIComponent(ds.source)}&dataset=${encodeURIComponent(ds.dataset)}`;
                return (
                  <Link
                    key={`${ds.source}-${ds.dataset}`}
                    href={href}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3 py-1.5 text-xs transition-colors hover:border-[var(--bw-border-strong)] hover:bg-[var(--bw-surface-elevated)]"
                  >
                    <span className="font-medium text-[var(--bw-ink)]">{ds.name}</span>
                    <span className="bw-num text-[11px] text-[var(--bw-ink-muted)]">
                      {formatInteger(ds.series_count)}
                    </span>
                  </Link>
                );
              })}
              <Link
                href="/references"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3 py-1.5 text-xs text-[var(--bw-ink-muted)] transition-colors hover:border-[var(--bw-border-strong)] hover:text-[var(--bw-ink)]"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Global references</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Featured Benchmarks & Observation Summary Strip */}
      <section aria-labelledby="featured-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="featured-heading" className="font-serif text-xl font-semibold text-[var(--bw-ink)]">
            Featured benchmarks &amp; observation summary
          </h2>
          {summary.latest_date && (
            <span className="bw-date text-xs text-[var(--bw-ink-muted)]">
              Latest observation: <strong className="font-mono text-[var(--bw-ink)]">{summary.latest_date}</strong> · Breadth:{" "}
              <span className="bw-num font-medium" style={{ color: "var(--bw-delta-up)" }}>
                {summary.up} up
              </span>{" "}
              /{" "}
              <span className="bw-num font-medium" style={{ color: "var(--bw-delta-down)" }}>
                {summary.down} down
              </span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {initialOverview.featured.map((item) => (
            <Link key={item.id} href={`/commodity/${item.id}`} className="group block">
              <Card className="flex h-full flex-col justify-between gap-3 p-4 transition-colors group-hover:border-[var(--bw-border-strong)]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[var(--bw-ink)] group-hover:text-[var(--bw-accent)]">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-[var(--bw-ink-muted)]">
                      {item.source_name || item.category}
                    </div>
                  </div>
                  <DeltaBadge percent={item.change_percent} />
                </div>

                <div className="flex items-end justify-between gap-2">
                  <div>
                    <div className="bw-num text-xl font-semibold text-[var(--bw-ink)]">
                      {formatPrice(item.price, 2)}
                    </div>
                    <div className="text-[11px] text-[var(--bw-ink-muted)]">
                      {item.currency} / {item.unit || "unit"}
                    </div>
                  </div>
                  <Sparkline
                    points={item.sparkline}
                    changePercent={item.change_percent}
                    width={88}
                    height={28}
                  />
                </div>
              </Card>
            </Link>
          ))}
        </div>

        {/* Risers / Fallers horizontal summary */}
        {(summary.top_risers.length > 0 || summary.top_fallers.length > 0) && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Card className="p-4">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                Largest {range} increases
              </h3>
              <div className="space-y-1.5">
                {summary.top_risers.slice(0, 3).map((item) => (
                  <Link
                    key={item.id}
                    href={`/commodity/${item.id}`}
                    className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-xs hover:bg-[var(--bw-surface-muted)]"
                  >
                    <span className="truncate font-medium text-[var(--bw-ink)]">{item.name}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="bw-num text-[var(--bw-ink-muted)]">
                        {formatPrice(item.price, 2)} {item.currency}
                      </span>
                      <DeltaBadge percent={item.change_percent} />
                    </div>
                  </Link>
                ))}
              </div>
            </Card>

            <Card className="p-4">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                Largest {range} decreases
              </h3>
              <div className="space-y-1.5">
                {summary.top_fallers.slice(0, 3).map((item) => (
                  <Link
                    key={item.id}
                    href={`/commodity/${item.id}`}
                    className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-xs hover:bg-[var(--bw-surface-muted)]"
                  >
                    <span className="truncate font-medium text-[var(--bw-ink)]">{item.name}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="bw-num text-[var(--bw-ink-muted)]">
                        {formatPrice(item.price, 2)} {item.currency}
                      </span>
                      <DeltaBadge percent={item.change_percent} />
                    </div>
                  </Link>
                ))}
              </div>
            </Card>
          </div>
        )}
      </section>

      {/* Main TanStack Benchmarks Workspace */}
      <section id="benchmarks" aria-labelledby="benchmarks-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="benchmarks-heading" className="font-serif text-2xl font-semibold text-[var(--bw-ink)]">
              Commodity benchmarks
            </h2>
            <p className="text-xs text-[var(--bw-ink-muted)]">
              Showing <span className="bw-num font-medium text-[var(--bw-ink)]">{filteredData.length}</span> of{" "}
              <span className="bw-num">{allItems.length}</span> benchmarks · Window{" "}
              <span className="font-mono font-medium">{range}</span>
              {isFetching ? " · Updating…" : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Range switcher */}
            <div className="flex items-center gap-0.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface)] p-0.5">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    range === r
                      ? "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                      : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            {/* Layout switch */}
            <div className="flex items-center gap-0.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface)] p-0.5">
              <button
                type="button"
                aria-label="Table layout"
                onClick={() => setLayout("table")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
                  layout === "table"
                    ? "bg-[var(--bw-surface-muted)] text-[var(--bw-ink)]"
                    : "text-[var(--bw-ink-muted)]"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Table
              </button>
              <button
                type="button"
                aria-label="Cards layout"
                onClick={() => setLayout("cards")}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium cursor-pointer ${
                  layout === "cards"
                    ? "bg-[var(--bw-surface-muted)] text-[var(--bw-ink)]"
                    : "text-[var(--bw-ink-muted)]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
            </div>
          </div>
        </div>

        {/* Saved views & filter bar */}
        <Card className="space-y-3 p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant={!watchlistOnly && category === "all" && !query ? "primary" : "outline"}
              size="xs"
              onClick={() => {
                setWatchlistOnly(false);
                setCategory("all");
                setQuery("");
              }}
            >
              All benchmarks
            </Button>
            <Button
              variant={watchlistOnly ? "primary" : "outline"}
              size="xs"
              onClick={() => setWatchlistOnly((v) => !v)}
            >
              <Star className="h-3 w-3" />
              Watchlist ({watchlist.length})
            </Button>
            {savedViews.map((sv) => (
              <span
                key={sv.id}
                className="inline-flex items-center rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    setCategory(sv.category);
                    setQuery(sv.query);
                    setWatchlistOnly(sv.watchlistOnly);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 font-medium text-[var(--bw-ink)] hover:text-[var(--bw-accent)] cursor-pointer"
                >
                  <Bookmark className="h-3 w-3" />
                  {sv.name}
                </button>
                <button
                  type="button"
                  aria-label={`Remove saved view ${sv.name}`}
                  onClick={() => removeSavedView(sv.id)}
                  className="pr-1.5 text-[var(--bw-ink-subtle)] hover:text-[#990f3d] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {newViewOpen ? (
              <form onSubmit={handleCreateView} className="inline-flex items-center gap-1">
                <Input
                  value={newViewName}
                  onChange={(e) => setNewViewName(e.target.value)}
                  placeholder="View name…"
                  className="h-7 w-36 text-xs"
                />
                <Button type="submit" variant="primary" size="xs">
                  Save
                </Button>
                <Button type="button" variant="ghost" size="xs" onClick={() => setNewViewOpen(false)}>
                  Cancel
                </Button>
              </form>
            ) : (
              <Button variant="ghost" size="xs" onClick={() => setNewViewOpen(true)}>
                <Plus className="h-3 w-3" />
                Save view
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--bw-ink-subtle)]" />
                <Input
                  id="benchmarks-filter-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter benchmarks, units, sources…"
                  aria-label="Filter benchmarks"
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCategory("all")}
                  className={cn(
                    "rounded-md border px-2 py-1 text-xs capitalize transition-colors cursor-pointer",
                    category === "all"
                      ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] font-medium text-[var(--bw-accent)]"
                      : "border-[var(--bw-border)] text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                  )}
                >
                  All
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={cn(
                      "rounded-md border px-2 py-1 text-xs capitalize transition-colors cursor-pointer",
                      category.toLowerCase() === cat.toLowerCase()
                        ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] font-medium text-[var(--bw-accent)]"
                        : "border-[var(--bw-border)] text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative flex items-center gap-1.5">
              {layout === "table" && (
                <>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => setColumnsMenuOpen((v) => !v)}
                  >
                    <Columns3 className="h-3.5 w-3.5" />
                    Columns
                  </Button>
                  {columnsMenuOpen && (
                    <div className="absolute right-16 top-9 z-30 w-44 rounded-lg border border-[var(--bw-border-strong)] bg-[var(--bw-surface-elevated)] p-2 shadow-lg">
                      {table
                        .getAllLeafColumns()
                        .filter((col) => col.id !== "watch" && col.id !== "name")
                        .map((col) => (
                          <label
                            key={col.id}
                            className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs hover:bg-[var(--bw-surface-muted)]"
                          >
                            <input
                              type="checkbox"
                              checked={col.getIsVisible()}
                              onChange={col.getToggleVisibilityHandler()}
                            />
                            <span className="capitalize">{col.id.replace("_", " ")}</span>
                          </label>
                        ))}
                    </div>
                  )}
                </>
              )}
              <Button variant="outline" size="xs" onClick={exportFilteredCsv}>
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </Button>
            </div>
          </div>
        </Card>

        {/* Data Surface: TanStack Table OR Cards */}
        {layout === "table" ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  {table.getHeaderGroups().map((hg) => (
                    <tr
                      key={hg.id}
                      className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 text-[11px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]"
                    >
                      {hg.headers.map((header) => {
                        const canSort = header.column.getCanSort();
                        const sorted = header.column.getIsSorted();
                        const rightAlign = ["price", "change", "change_percent", "sparkline", "date"].includes(
                          header.column.id
                        );
                        return (
                          <th
                            key={header.id}
                            className={cn(
                              "px-3 py-2.5 whitespace-nowrap",
                              rightAlign && "text-right"
                            )}
                          >
                            {canSort ? (
                              <button
                                type="button"
                                onClick={header.column.getToggleSortingHandler()}
                                className={cn(
                                  "inline-flex items-center gap-1 hover:text-[var(--bw-ink)] cursor-pointer",
                                  rightAlign && "flex-row-reverse"
                                )}
                              >
                                {flexRender(header.column.columnDef.header, header.getContext())}
                                {sorted === "asc" ? (
                                  <ArrowUp className="h-3 w-3" />
                                ) : sorted === "desc" ? (
                                  <ArrowDown className="h-3 w-3" />
                                ) : (
                                  <ArrowUpDown className="h-3 w-3 opacity-40" />
                                )}
                              </button>
                            ) : (
                              flexRender(header.column.columnDef.header, header.getContext())
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-[var(--bw-border)]">
                  {table.getRowModel().rows.length === 0 ? (
                    <tr>
                      <td colSpan={columns.length} className="px-4 py-10 text-center text-xs text-[var(--bw-ink-muted)]">
                        No benchmarks match the active filter.
                      </td>
                    </tr>
                  ) : (
                    table.getRowModel().rows.map((row) => (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-[var(--bw-surface-muted)]/40"
                      >
                        {row.getVisibleCells().map((cell) => (
                          <td key={cell.id} className="px-3 py-2.5 align-middle">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredData.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between gap-3 p-4 transition-colors hover:border-[var(--bw-border-strong)]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/commodity/${item.id}`}
                      className="block truncate font-serif text-base font-semibold text-[var(--bw-ink)] hover:text-[var(--bw-accent)]"
                    >
                      {item.name}
                    </Link>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <Badge className="capitalize">{item.category}</Badge>
                      <span className="bw-date font-mono text-[11px] text-[var(--bw-ink-muted)]">
                        {item.date || "—"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Toggle watchlist for ${item.name}`}
                    onClick={() => toggleWatchlist(item.id)}
                    className="rounded p-1 text-[var(--bw-ink-subtle)] hover:bg-[var(--bw-surface-muted)] cursor-pointer"
                  >
                    <Star
                      className="h-4 w-4"
                      fill={isWatched(item.id) ? "currentColor" : "none"}
                      style={isWatched(item.id) ? { color: "var(--bw-accent)" } : undefined}
                    />
                  </button>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div>
                    <div className="bw-num text-2xl font-semibold text-[var(--bw-ink)]">
                      {formatPrice(item.price, 2)}
                    </div>
                    <div className="text-[11px] text-[var(--bw-ink-muted)]">
                      {item.currency} / {item.unit || "unit"}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <DeltaBadge percent={item.change_percent} />
                    <Sparkline
                      points={item.sparkline}
                      changePercent={item.change_percent}
                      width={96}
                      height={26}
                    />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
