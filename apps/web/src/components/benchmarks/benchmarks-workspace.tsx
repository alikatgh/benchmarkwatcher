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
  type ColumnOrderState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BarChart2,
  Bookmark,
  BookmarkPlus,
  Building2,
  ChevronDown,
  ChevronUp,
  Columns3,
  Database,
  Download,
  Filter,
  GitCompareArrows,
  Globe,
  LayoutGrid,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Table2,
  X,
} from "lucide-react";
import {
  api,
  type CommoditiesListResponse,
  type CommodityDetail,
  type CommoditySummary,
  type OverviewResponse,
} from "@benchmarkwatcher/api-client";
import {
  Badge,
  Button,
  Card,
  DeltaBadge,
  Input,
  SegmentedControl,
  cn,
  formatInteger,
  formatPrice,
  formatSignedDelta,
  usePreferences,
} from "@benchmarkwatcher/ui";
import { Sparkline, type SparklineStyle } from "@/components/charts/sparkline";
import { BenchmarkDetailDrawer } from "./benchmark-detail-drawer";
import { HomeVisualExplorer } from "./home-visual-explorer";
import { QuickVisualsDialog } from "@/components/charts/quick-visuals-dialog";

const columnHelper = createColumnHelper<CommoditySummary>();
const RANGES = ["1W", "1M", "3M", "6M", "1Y", "ALL"] as const;

type DirectionFilter = "all" | "up" | "down" | "flat";
type FrequencyFilter = "all" | "daily" | "monthly";
type AvailabilityFilter = "all" | "available" | "unavailable" | "has-change" | "no-change";
type CardStyle = "full" | "minimal" | "dense";
type CardCols = "auto" | "2" | "3" | "4";

interface SavedView {
  id: string;
  name: string;
  category: string;
  query: string;
  watchlistOnly: boolean;
  range?: string;
  direction?: DirectionFilter;
  frequency?: FrequencyFilter;
  availability?: AvailabilityFilter;
  sorting?: SortingState;
}

interface CardSettings {
  showCategory: boolean;
  showPct: boolean;
  showAbs: boolean;
  showDate: boolean;
  showUnit: boolean;
  showFreq: boolean;
  cols: CardCols;
  style: CardStyle;
  sort: "name-asc" | "name-desc" | "change-desc" | "change-asc" | "price-desc" | "price-asc";
}

const DEFAULT_CARD_SETTINGS: CardSettings = {
  showCategory: true,
  showPct: true,
  showAbs: true,
  showDate: true,
  showUnit: true,
  showFreq: true,
  cols: "auto",
  style: "full",
  sort: "name-asc",
};

const DEFAULT_COLUMN_ORDER: ColumnOrderState = [
  "select",
  "watch",
  "name",
  "category",
  "price",
  "change",
  "change_percent",
  "sparkline",
  "date",
];

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function BenchmarksWorkspace({
  initialOverview,
  initialCommodities,
}: {
  initialOverview: OverviewResponse;
  initialCommodities: CommoditiesListResponse;
}) {
  const searchParams = useSearchParams();
  const {
    layout,
    setLayout,
    density,
    setDensity,
    watchlist,
    toggleWatchlist,
    watchMany,
    isWatched,
    addBenchmarksToResearch,
  } = usePreferences();

  const [range, setRange] = React.useState<string>("1Y");
  const [category, setCategory] = React.useState<string>(searchParams.get("category") || "all");
  const [query, setQuery] = React.useState<string>("");
  const [watchlistOnly, setWatchlistOnly] = React.useState<boolean>(
    searchParams.get("view") === "watchlist"
  );
  const [direction, setDirection] = React.useState<DirectionFilter>("all");
  const [frequency, setFrequency] = React.useState<FrequencyFilter>("all");
  const [availability, setAvailability] = React.useState<AvailabilityFilter>("all");

  const [sorting, setSorting] = React.useState<SortingState>([{ id: "name", desc: false }]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [columnOrder, setColumnOrder] = React.useState<ColumnOrderState>(DEFAULT_COLUMN_ORDER);
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [focusedRowIdx, setFocusedRowIdx] = React.useState<number>(-1);

  // Panels & popovers
  const [controlsCollapsed, setControlsCollapsed] = React.useState(false);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [columnsMenuOpen, setColumnsMenuOpen] = React.useState(false);
  const [cardSettingsOpen, setCardSettingsOpen] = React.useState(false);
  const [savedViews, setSavedViews] = React.useState<SavedView[]>([]);
  const [newViewOpen, setNewViewOpen] = React.useState(false);
  const [newViewName, setNewViewName] = React.useState("");

  // Sparkline preferences
  const [sparkStyle, setSparkStyle] = React.useState<SparklineStyle>("area");
  const [sparkShowMA, setSparkShowMA] = React.useState(false);
  const [sparkShowHL, setSparkShowHL] = React.useState(false);

  // Card settings
  const [cardSettings, setCardSettings] = React.useState<CardSettings>(DEFAULT_CARD_SETTINGS);

  // Slide-over quick-detail / comparison drawer + Quick Visuals dialog
  const [drawerIds, setDrawerIds] = React.useState<string[]>([]);
  const [quickVisualItems, setQuickVisualItems] = React.useState<CommodityDetail[]>([]);
  const [quickVisualOpen, setQuickVisualOpen] = React.useState(false);
  const [bulkNotice, setBulkNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    const paramCat = searchParams.get("category");
    const paramView = searchParams.get("view");
    const paramWs = searchParams.get("workspace");
    if (paramCat) {
      setCategory(paramCat);
      setWatchlistOnly(false);
    }
    if (paramView === "watchlist") {
      setWatchlistOnly(true);
    }
    if (paramWs === "research") {
      window.dispatchEvent(new CustomEvent("bw:open-notes"));
    }
  }, [searchParams]);

  React.useEffect(() => {
    try {
      const storedViews = localStorage.getItem("bw-saved-views");
      if (storedViews) setSavedViews(JSON.parse(storedViews));
      const storedCards = localStorage.getItem("bw-grid-settings");
      if (storedCards) setCardSettings({ ...DEFAULT_CARD_SETTINGS, ...JSON.parse(storedCards) });
    } catch {}
  }, []);

  // Listen for Command Search opening a benchmark inside the quick-detail drawer
  React.useEffect(() => {
    function onOpenDrawer(e: Event) {
      const id = (e as CustomEvent<{ id?: string }>).detail?.id;
      if (id) setDrawerIds([id]);
    }
    window.addEventListener("bw:open-benchmark-drawer", onOpenDrawer);
    return () => window.removeEventListener("bw:open-benchmark-drawer", onOpenDrawer);
  }, []);

  function updateCardSettings(patch: Partial<CardSettings>) {
    setCardSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem("bw-grid-settings", JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function flashBulk(msg: string) {
    setBulkNotice(msg);
    setTimeout(() => setBulkNotice(null), 3500);
  }

  const { data: commoditiesResp, isFetching } = useQuery({
    queryKey: ["commodities", range],
    queryFn: () => api.commodities({ range }),
    initialData: range === "1Y" ? initialCommodities : undefined,
  });

  const allItems = commoditiesResp?.data ?? initialCommodities.data;
  const categories = commoditiesResp?.meta.categories ?? initialCommodities.meta.categories;
  const summary = commoditiesResp?.meta.summary ?? initialOverview.market_summary;

  // Quick-find cadence & direction summary counts
  const quickStats = React.useMemo(() => {
    let rising = 0;
    let falling = 0;
    let flat = 0;
    let daily = 0;
    let monthly = 0;
    for (const item of allItems) {
      if (item.change_percent != null) {
        if (item.change_percent > 0) rising++;
        else if (item.change_percent < 0) falling++;
        else flat++;
      }
      if (item.frequency?.toLowerCase() === "daily") daily++;
      if (item.frequency?.toLowerCase() === "monthly") monthly++;
    }
    return { rising, falling, flat, daily, monthly };
  }, [allItems]);

  // Per-category breadth bars for Market Pulse
  const categoryBreadth = React.useMemo(() => {
    const map = new Map<string, { total: number; up: number; down: number; flat: number }>();
    for (const item of allItems) {
      const cat = (item.category || "other").toLowerCase();
      const entry = map.get(cat) || { total: 0, up: 0, down: 0, flat: 0 };
      entry.total += 1;
      if (item.change_percent == null || item.change_percent === 0) entry.flat += 1;
      else if (item.change_percent > 0) entry.up += 1;
      else entry.down += 1;
      map.set(cat, entry);
    }
    return Array.from(map.entries()).sort((a, b) => b[1].total - a[1].total);
  }, [allItems]);

  const filteredData = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (watchlistOnly && !watchlist.includes(item.id)) return false;
      if (category !== "all" && item.category.toLowerCase() !== category.toLowerCase()) return false;
      if (frequency !== "all" && (item.frequency || "").toLowerCase() !== frequency) return false;
      if (direction === "up" && !(typeof item.change_percent === "number" && item.change_percent > 0)) return false;
      if (direction === "down" && !(typeof item.change_percent === "number" && item.change_percent < 0)) return false;
      if (direction === "flat" && !(item.change_percent === 0 || item.change_percent === null)) return false;
      if (availability === "available" && item.price == null) return false;
      if (availability === "unavailable" && item.price != null) return false;
      if (availability === "has-change" && item.change_percent == null) return false;
      if (availability === "no-change" && item.change_percent != null) return false;
      if (!q) return true;
      return `${item.name} ${item.id} ${item.category} ${item.source_name} ${item.unit}`
        .toLowerCase()
        .includes(q);
    });
  }, [allItems, category, query, watchlistOnly, watchlist, frequency, direction, availability]);

  const sortedCardData = React.useMemo(() => {
    const copy = [...filteredData];
    copy.sort((a, b) => {
      switch (cardSettings.sort) {
        case "name-desc":
          return b.name.localeCompare(a.name);
        case "change-desc":
          return (b.change_percent ?? -Infinity) - (a.change_percent ?? -Infinity);
        case "change-asc":
          return (a.change_percent ?? Infinity) - (b.change_percent ?? Infinity);
        case "price-desc":
          return (b.price ?? -Infinity) - (a.price ?? -Infinity);
        case "price-asc":
          return (a.price ?? Infinity) - (b.price ?? Infinity);
        default:
          return a.name.localeCompare(b.name);
      }
    });
    return copy;
  }, [filteredData, cardSettings.sort]);

  function openBenchmark(e: React.MouseEvent, id: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    setDrawerIds([id]);
  }

  function toggleRowSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAllVisible() {
    const visibleIds = filteredData.map((d) => d.id);
    const allChecked = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allChecked) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  async function launchQuickVisualForIds(ids: string[]) {
    const slice = ids.slice(0, 8);
    if (!slice.length) return;
    try {
      const results = await Promise.all(slice.map((id) => api.commodityDetail(id).then((r) => r.data)));
      setQuickVisualItems(results);
      setQuickVisualOpen(true);
    } catch {
      flashBulk("Could not load series details for Quick visual.");
    }
  }

  const columns = React.useMemo(
    () => [
      columnHelper.display({
        id: "select",
        header: () => {
          const visibleIds = filteredData.map((d) => d.id);
          const checkedCount = visibleIds.filter((id) => selectedIds.includes(id)).length;
          const allChecked = visibleIds.length > 0 && checkedCount === visibleIds.length;
          return (
            <input
              type="checkbox"
              aria-label="Select all visible benchmarks"
              checked={allChecked}
              ref={(el) => {
                if (el) el.indeterminate = checkedCount > 0 && checkedCount < visibleIds.length;
              }}
              onChange={toggleAllVisible}
              className="cursor-pointer accent-[var(--bw-accent)]"
            />
          );
        },
        cell: (info) => {
          const id = info.row.original.id;
          return (
            <input
              type="checkbox"
              aria-label={`Select ${info.row.original.name}`}
              checked={selectedIds.includes(id)}
              onChange={() => toggleRowSelect(id)}
              className="cursor-pointer accent-[var(--bw-accent)]"
            />
          );
        },
      }),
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
              className="bw-pressable inline-flex h-7 w-7 items-center justify-center rounded text-[var(--bw-ink-subtle)] hover:bg-[var(--bw-surface-muted)] hover:text-[var(--bw-accent)] cursor-pointer"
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
                onClick={(e) => openBenchmark(e, row.id)}
                className="font-medium text-[var(--bw-ink)] hover:text-[var(--bw-accent)] hover:underline"
              >
                {row.name}
              </Link>
              {density === "comfortable" && (
                <div className="text-[11px] text-[var(--bw-ink-muted)]">
                  {row.source_name || row.frequency} · {row.unit || row.currency}
                </div>
              )}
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
              height={density === "compact" ? 22 : 28}
              style={sparkStyle}
              showMA={sparkShowMA}
              showHighLow={sparkShowHL}
            />
          </div>
        ),
      }),
      columnHelper.accessor("date", {
        header: "As of",
        cell: (info) => (
          <div className="bw-date text-right text-[11px] text-[var(--bw-ink-muted)]">
            {info.getValue() || "—"}
          </div>
        ),
      }),
    ],
    [isWatched, toggleWatchlist, range, selectedIds, filteredData, density, sparkStyle, sparkShowMA, sparkShowHL]
  );

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting, columnVisibility, columnOrder },
    enableMultiSort: true,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const sortedRows = table.getRowModel().rows;

  // Keyboard J/K stepping + Enter to open highlighted row in quick-detail drawer
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (layout !== "table" || drawerIds.length > 0 || quickVisualOpen || isEditableTarget(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "j" || e.key === "J") {
        e.preventDefault();
        setFocusedRowIdx((idx) => Math.min(sortedRows.length - 1, idx + 1));
      } else if (e.key === "k" || e.key === "K") {
        e.preventDefault();
        setFocusedRowIdx((idx) => Math.max(0, idx - 1));
      } else if (e.key === "Enter" && focusedRowIdx >= 0 && sortedRows[focusedRowIdx]) {
        e.preventDefault();
        setDrawerIds([sortedRows[focusedRowIdx].original.id]);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [layout, drawerIds.length, quickVisualOpen, sortedRows, focusedRowIdx]);

  function moveColumn(colId: string, dir: -1 | 1) {
    setColumnOrder((prev) => {
      const idx = prev.indexOf(colId);
      const target = idx + dir;
      if (idx < 3 || target < 3 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  }

  function handleCreateView(e: React.FormEvent) {
    e.preventDefault();
    if (!newViewName.trim()) return;
    const nextView: SavedView = {
      id: `view-${Date.now().toString(36)}`,
      name: newViewName.trim(),
      category,
      query,
      watchlistOnly,
      range,
      direction,
      frequency,
      availability,
      sorting,
    };
    const next = [...savedViews, nextView];
    setSavedViews(next);
    try {
      localStorage.setItem("bw-saved-views", JSON.stringify(next));
    } catch {}
    setNewViewName("");
    setNewViewOpen(false);
  }

  function applySavedView(sv: SavedView) {
    setCategory(sv.category);
    setQuery(sv.query);
    setWatchlistOnly(sv.watchlistOnly);
    if (sv.range) setRange(sv.range);
    setDirection(sv.direction || "all");
    setFrequency(sv.frequency || "all");
    setAvailability(sv.availability || "all");
    if (sv.sorting) setSorting(sv.sorting);
  }

  function removeSavedView(id: string) {
    const next = savedViews.filter((v) => v.id !== id);
    setSavedViews(next);
    try {
      localStorage.setItem("bw-saved-views", JSON.stringify(next));
    } catch {}
  }

  function resetAllFilters() {
    setWatchlistOnly(false);
    setCategory("all");
    setQuery("");
    setDirection("all");
    setFrequency("all");
    setAvailability("all");
  }

  function exportCsv(rowsToExport: CommoditySummary[], filename: string) {
    const safe = (v: unknown) => {
      const s = String(v ?? "");
      return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    };
    const header = ["id", "name", "category", "price", "currency", "unit", "change", "change_percent", "date", "source_name"];
    const lines = [
      header.join(","),
      ...rowsToExport.map((r) =>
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
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  const activeFilterChips: Array<{ label: string; clear: () => void }> = [];
  if (watchlistOnly) activeFilterChips.push({ label: "Watchlist only", clear: () => setWatchlistOnly(false) });
  if (category !== "all") activeFilterChips.push({ label: `Category: ${category}`, clear: () => setCategory("all") });
  if (direction !== "all") activeFilterChips.push({ label: `Direction: ${direction}`, clear: () => setDirection("all") });
  if (frequency !== "all") activeFilterChips.push({ label: `Frequency: ${frequency}`, clear: () => setFrequency("all") });
  if (availability !== "all") activeFilterChips.push({ label: `Availability: ${availability}`, clear: () => setAvailability("all") });
  if (query.trim()) activeFilterChips.push({ label: `Search: "${query.trim()}"`, clear: () => setQuery("") });

  const cov = initialOverview.coverage;

  return (
    <div className="mx-auto max-w-[1320px] space-y-8">
      {/* Editorial Data Library Hero */}
      <section className="space-y-6 border-b border-[var(--bw-border)] pb-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <h1 className="font-serif text-3xl font-semibold tracking-[-0.02em] text-[var(--bw-ink)] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Commodities. Countries. Companies.
            </h1>
            <p className="text-sm leading-relaxed text-[var(--bw-ink-muted)] sm:text-base">
              Public historical benchmark prices, World Bank &amp; FAOSTAT country datasets, and
              source-linked SEC company disclosures—every figure traceable to its publisher and observation date.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="bw-card-elevated rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3.5 py-2.5">
              <div className="bw-num text-lg font-semibold text-[var(--bw-ink)]">
                {formatInteger(cov.observation_count)}
              </div>
              <div className="bw-section-hd mt-0.5">Saved observations</div>
            </div>
            <div className="bw-card-elevated rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3.5 py-2.5">
              <div className="bw-num text-lg font-semibold text-[var(--bw-ink)]">
                {formatInteger(cov.history_count)}
              </div>
              <div className="bw-section-hd mt-0.5">Library histories</div>
            </div>
            <div className="bw-card-elevated rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3.5 py-2.5">
              <div className="bw-num text-lg font-semibold text-[var(--bw-ink)]">
                {formatInteger(cov.dataset_count)}
              </div>
              <div className="bw-section-hd mt-0.5">Published datasets</div>
            </div>
          </div>
        </div>

        {/* 3 Collection entry cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Card className="flex flex-col justify-between gap-3 p-4 transition-colors hover:border-[var(--bw-border-strong)]">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="bw-section-hd text-[var(--bw-accent)]">Commodities</span>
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
                <span className="bw-section-hd inline-flex items-center gap-1">
                  <Database className="h-3 w-3" />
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
                <span className="bw-section-hd inline-flex items-center gap-1">
                  <Building2 className="h-3 w-3" />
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
              <span className="bw-section-hd">Inside the saved library</span>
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
                    className="bw-pressable inline-flex items-center gap-2 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3 py-1.5 text-xs hover:border-[var(--bw-border-strong)] hover:bg-[var(--bw-surface-elevated)]"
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
                className="bw-pressable inline-flex items-center gap-1.5 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3 py-1.5 text-xs text-[var(--bw-ink-muted)] hover:border-[var(--bw-border-strong)] hover:text-[var(--bw-ink)]"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>Global references</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Featured Benchmarks & Market Pulse */}
      <section aria-labelledby="featured-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="featured-heading" className="font-serif text-xl font-semibold text-[var(--bw-ink)]">
            Featured benchmarks &amp; observation summary
          </h2>
          {summary.latest_date && (
            <span className="bw-date text-xs text-[var(--bw-ink-muted)]">
              Latest observation: <strong className="text-[var(--bw-ink)]">{summary.latest_date}</strong> · Breadth:{" "}
              <span className="bw-num font-medium" style={{ color: "var(--bw-delta-up)" }}>
                {summary.up} up
              </span>{" "}
              /{" "}
              <span className="bw-num font-medium" style={{ color: "var(--bw-delta-down)" }}>
                {summary.down} down
              </span>{" "}
              · {quickStats.daily} daily / {quickStats.monthly} monthly
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {initialOverview.featured.map((item) => (
            <Link
              key={item.id}
              href={`/commodity/${item.id}`}
              onClick={(e) => openBenchmark(e, item.id)}
              className="group block"
            >
              <Card className="bw-pressable flex h-full flex-col justify-between gap-3 p-4 group-hover:border-[var(--bw-border-strong)]">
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

        {/* Risers / Fallers + Per-Category Breadth Stacked Bars */}
        {(summary.top_risers.length > 0 || summary.top_fallers.length > 0) && (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <Card className="p-4">
              <h3 className="bw-section-hd mb-2.5">Largest {range} increases</h3>
              <div className="space-y-1.5">
                {summary.top_risers.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={`/commodity/${item.id}`}
                    onClick={(e) => openBenchmark(e, item.id)}
                    className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-xs transition-colors hover:bg-[var(--bw-surface-muted)]"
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
              <h3 className="bw-section-hd mb-2.5">Largest {range} decreases</h3>
              <div className="space-y-1.5">
                {summary.top_fallers.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={`/commodity/${item.id}`}
                    onClick={(e) => openBenchmark(e, item.id)}
                    className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-xs transition-colors hover:bg-[var(--bw-surface-muted)]"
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
              <h3 className="bw-section-hd mb-2.5">Category breadth ({range})</h3>
              <div className="space-y-2.5">
                {categoryBreadth.slice(0, 5).map(([cat, st]) => (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <button
                        type="button"
                        onClick={() => setCategory(cat)}
                        className="font-medium capitalize text-[var(--bw-ink)] hover:text-[var(--bw-accent)] hover:underline cursor-pointer"
                      >
                        {cat}
                      </button>
                      <span className="bw-num text-[10.5px] text-[var(--bw-ink-muted)]">
                        {st.up}↑ · {st.down}↓ · {st.total}
                      </span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bw-surface-muted)]">
                      <div style={{ width: `${(st.up / st.total) * 100}%`, backgroundColor: "var(--bw-delta-up)" }} />
                      <div style={{ width: `${(st.flat / st.total) * 100}%`, backgroundColor: "var(--bw-delta-flat)" }} />
                      <div style={{ width: `${(st.down / st.total) * 100}%`, backgroundColor: "var(--bw-delta-down)" }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* Collapsible Home Visual Explorer */}
        <HomeVisualExplorer
          items={allItems}
          range={range}
          onSelectBenchmark={(id) => setDrawerIds([id])}
        />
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
              {isFetching ? " · Updating…" : ""} · Click any row for quick detail drawer
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Animated range switcher */}
            <div className="flex items-center gap-0.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface)] p-0.5">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={range === r}
                  onClick={() => setRange(r)}
                  className={cn(
                    "bw-pressable rounded px-2 py-1 font-mono text-xs font-medium cursor-pointer",
                    range === r
                      ? "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                      : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                  )}
                >
                  {r}
                </button>
              ))}
            </div>

            {/* Animated Table / Cards segmented switch */}
            <SegmentedControl
              ariaLabel="Benchmark layout"
              value={layout}
              onChange={setLayout}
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

            <Button
              variant="ghost"
              size="xs"
              onClick={() => setControlsCollapsed((v) => !v)}
              title={controlsCollapsed ? "Show workspace controls" : "Hide workspace controls"}
            >
              {controlsCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              {controlsCollapsed ? "Show controls" : "Hide controls"}
            </Button>
          </div>
        </div>

        {/* Saved views, Quick-find, Filters, Columns & Export bar */}
        {!controlsCollapsed && (
          <Card className="bw-content-in space-y-3 p-3.5">
            {/* Saved views row with animated underline */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--bw-border)] pb-2.5">
              <button
                type="button"
                aria-pressed={!watchlistOnly && category === "all" && !query && direction === "all" && frequency === "all"}
                onClick={resetAllFilters}
                className={cn(
                  "bw-tab-underline bw-pressable rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                  !watchlistOnly && category === "all" && !query && direction === "all" && frequency === "all"
                    ? "text-[var(--bw-accent)]"
                    : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                )}
              >
                All benchmarks
              </button>
              <button
                type="button"
                aria-pressed={watchlistOnly}
                onClick={() => setWatchlistOnly((v) => !v)}
                className={cn(
                  "bw-tab-underline bw-pressable inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer",
                  watchlistOnly
                    ? "text-[var(--bw-accent)]"
                    : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                )}
              >
                <Star className="h-3 w-3" />
                Watchlist <span className="bw-num">({watchlist.length})</span>
              </button>
              {savedViews.map((sv) => (
                <span
                  key={sv.id}
                  className="inline-flex items-center rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] text-xs"
                >
                  <button
                    type="button"
                    onClick={() => applySavedView(sv)}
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

            {/* Search, categories & tools */}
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
                      "bw-pressable rounded-md border px-2 py-1 text-xs capitalize cursor-pointer",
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
                        "bw-pressable rounded-md border px-2 py-1 text-xs capitalize cursor-pointer",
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

              <div className="relative flex flex-wrap items-center gap-1.5">
                <Button
                  variant={filtersOpen || direction !== "all" || frequency !== "all" || availability !== "all" ? "primary" : "outline"}
                  size="xs"
                  onClick={() => setFiltersOpen((v) => !v)}
                >
                  <Filter className="h-3.5 w-3.5" />
                  Filters
                </Button>

                {layout === "table" && (
                  <>
                    <Button variant={columnsMenuOpen ? "primary" : "outline"} size="xs" onClick={() => setColumnsMenuOpen((v) => !v)}>
                      <Columns3 className="h-3.5 w-3.5" />
                      Columns &amp; density
                    </Button>
                    {columnsMenuOpen && (
                      <div className="bw-popover-in absolute right-20 top-9 z-30 w-64 space-y-3 rounded-lg border border-[var(--bw-border-strong)] bg-[var(--bw-surface-elevated)] p-3 text-xs shadow-xl">
                        <div>
                          <div className="bw-section-hd mb-1.5">Row density</div>
                          <SegmentedControl
                            ariaLabel="Table row density"
                            value={density}
                            onChange={setDensity}
                            className="w-full"
                            options={[
                              { value: "comfortable", label: "Comfortable" },
                              { value: "compact", label: "Compact" },
                            ]}
                          />
                        </div>

                        <div>
                          <div className="bw-section-hd mb-1.5">Sparkline style</div>
                          <div className="flex flex-wrap gap-1">
                            {(["area", "line", "step", "bar", "range"] as SparklineStyle[]).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setSparkStyle(st)}
                                className={cn(
                                  "rounded border px-2 py-0.5 text-[11px] capitalize cursor-pointer",
                                  sparkStyle === st
                                    ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] text-[var(--bw-accent)]"
                                    : "border-[var(--bw-border)] text-[var(--bw-ink-muted)]"
                                )}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                          <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[var(--bw-ink-muted)]">
                            <label className="flex cursor-pointer items-center gap-1">
                              <input type="checkbox" checked={sparkShowMA} onChange={(e) => setSparkShowMA(e.target.checked)} />
                              7p MA
                            </label>
                            <label className="flex cursor-pointer items-center gap-1">
                              <input type="checkbox" checked={sparkShowHL} onChange={(e) => setSparkShowHL(e.target.checked)} />
                              High/Low
                            </label>
                          </div>
                        </div>

                        <div className="border-t border-[var(--bw-border)] pt-2">
                          <div className="bw-section-hd mb-1">Columns &amp; order</div>
                          {columnOrder
                            .filter((id) => !["select", "watch", "name"].includes(id))
                            .map((colId) => {
                              const col = table.getColumn(colId);
                              if (!col) return null;
                              return (
                                <div key={colId} className="flex items-center justify-between gap-2 rounded px-1 py-1 hover:bg-[var(--bw-surface-muted)]">
                                  <label className="flex cursor-pointer items-center gap-2">
                                    <input
                                      type="checkbox"
                                      checked={col.getIsVisible()}
                                      onChange={col.getToggleVisibilityHandler()}
                                    />
                                    <span className="capitalize">{colId.replace("_", " ")}</span>
                                  </label>
                                  <div className="flex items-center gap-0.5">
                                    <button
                                      type="button"
                                      aria-label={`Move ${colId} left`}
                                      onClick={() => moveColumn(colId, -1)}
                                      className="rounded p-0.5 text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)] cursor-pointer"
                                    >
                                      <ArrowLeft className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Move ${colId} right`}
                                      onClick={() => moveColumn(colId, 1)}
                                      className="rounded p-0.5 text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)] cursor-pointer"
                                    >
                                      <ArrowRight className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {layout === "cards" && (
                  <Button variant={cardSettingsOpen ? "primary" : "outline"} size="xs" onClick={() => setCardSettingsOpen((v) => !v)}>
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Card options
                  </Button>
                )}

                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => exportCsv(filteredData, `benchmarkwatcher-${category}-${range.toLowerCase()}.csv`)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </Button>
              </div>
            </div>

            {/* Quick-Find movement & cadence pills */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--bw-border)] pt-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ["all", "All", allItems.length, () => { setDirection("all"); setFrequency("all"); }],
                    ["up", "Rising", quickStats.rising, () => setDirection(direction === "up" ? "all" : "up")],
                    ["down", "Falling", quickStats.falling, () => setDirection(direction === "down" ? "all" : "down")],
                    ["flat", "Flat", quickStats.flat, () => setDirection(direction === "flat" ? "all" : "flat")],
                    ["daily", "Daily", quickStats.daily, () => setFrequency(frequency === "daily" ? "all" : "daily")],
                    ["monthly", "Monthly", quickStats.monthly, () => setFrequency(frequency === "monthly" ? "all" : "monthly")],
                  ] as const
                ).map(([key, label, count, onClick]) => {
                  const active =
                    (key === "all" && direction === "all" && frequency === "all") ||
                    direction === key ||
                    frequency === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={onClick}
                      className={cn(
                        "bw-pressable inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium cursor-pointer",
                        active
                          ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] text-[var(--bw-accent)]"
                          : "border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                      )}
                    >
                      <span>{label}</span>
                      <span className="bw-num opacity-75">{count}</span>
                    </button>
                  );
                })}
              </div>

              {sorting.length > 1 && (
                <span className="text-[11px] text-[var(--bw-ink-muted)]">
                  Multi-sort active ({sorting.map((s, i) => `${i + 1}. ${s.id}`).join(" → ")})
                </span>
              )}
            </div>

            {/* Expanded Multi-facet Filter Panel */}
            {filtersOpen && (
              <div className="bw-content-in grid grid-cols-1 gap-3 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3 text-xs sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="bw-section-hd block">Frequency</span>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as FrequencyFilter)}
                    className="h-8 w-full rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface)] px-2 text-xs"
                  >
                    <option value="all">All frequencies</option>
                    <option value="daily">Daily</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="bw-section-hd block">Historical direction</span>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as DirectionFilter)}
                    className="h-8 w-full rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface)] px-2 text-xs"
                  >
                    <option value="all">All directions</option>
                    <option value="up">Rising (&gt; 0%)</option>
                    <option value="down">Falling (&lt; 0%)</option>
                    <option value="flat">Flat / unchanged</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="bw-section-hd block">Availability</span>
                  <select
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value as AvailabilityFilter)}
                    className="h-8 w-full rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface)] px-2 text-xs"
                  >
                    <option value="all">All series</option>
                    <option value="available">Has latest value</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="has-change">Has window change</option>
                    <option value="no-change">No window change</option>
                  </select>
                </label>
              </div>
            )}

            {/* Expanded Card Options Panel (Grid View) */}
            {layout === "cards" && cardSettingsOpen && (
              <div className="bw-content-in space-y-3 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="space-y-1">
                    <span className="bw-section-hd block">Card style</span>
                    <SegmentedControl
                      ariaLabel="Card style"
                      value={cardSettings.style}
                      onChange={(style) => updateCardSettings({ style })}
                      options={[
                        { value: "full", label: "Full card" },
                        { value: "dense", label: "Dense grid" },
                        { value: "minimal", label: "Minimal row" },
                      ]}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="bw-section-hd block">Columns</span>
                    <SegmentedControl
                      ariaLabel="Card columns"
                      value={cardSettings.cols}
                      onChange={(cols) => updateCardSettings({ cols })}
                      options={[
                        { value: "auto", label: "Auto" },
                        { value: "2", label: "2" },
                        { value: "3", label: "3" },
                        { value: "4", label: "4" },
                      ]}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="bw-section-hd block">Sort</span>
                    <select
                      value={cardSettings.sort}
                      onChange={(e) => updateCardSettings({ sort: e.target.value as CardSettings["sort"] })}
                      className="h-7 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface)] px-2 text-xs"
                    >
                      <option value="name-asc">Name A → Z</option>
                      <option value="name-desc">Name Z → A</option>
                      <option value="change-desc">Obs. % Change ↓</option>
                      <option value="change-asc">Obs. % Change ↑</option>
                      <option value="price-desc">Price ↓</option>
                      <option value="price-asc">Price ↑</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[var(--bw-border)] pt-2 text-[11px] text-[var(--bw-ink-muted)]">
                  {(
                    [
                      ["showCategory", "Category"],
                      ["showPct", "% Change"],
                      ["showAbs", "Abs Change"],
                      ["showDate", "Date"],
                      ["showUnit", "Unit"],
                      ["showFreq", "Freq badge"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={cardSettings[key]}
                        onChange={(e) => updateCardSettings({ [key]: e.target.checked })}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Active removable filter chips */}
            {activeFilterChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={chip.clear}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--bw-accent)]/40 bg-[var(--bw-accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--bw-accent)] cursor-pointer hover:opacity-80"
                  >
                    {chip.label}
                    <X className="h-3 w-3" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[11px] font-medium text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)] hover:underline cursor-pointer"
                >
                  Reset view filters
                </button>
              </div>
            )}
          </Card>
        )}

        {/* Bulk Selection Action Bar */}
        {selectedIds.length > 0 && (
          <div className="bw-content-in flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--bw-accent)]/40 bg-[var(--bw-accent-soft)] px-4 py-2.5 text-xs">
            <div className="font-medium text-[var(--bw-ink)]">
              <span className="bw-num font-semibold text-[var(--bw-accent)]">{selectedIds.length}</span> selected
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  watchMany(selectedIds);
                  flashBulk(`Added ${selectedIds.length} benchmarks to watchlist.`);
                }}
              >
                <Star className="h-3.5 w-3.5" />
                Watch selected
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  const matched = allItems.filter((i) => selectedIds.includes(i.id));
                  addBenchmarksToResearch(
                    matched.map((m) => ({
                      id: m.id,
                      name: m.name,
                      price: m.price,
                      currency: m.currency,
                      unit: m.unit,
                      date: m.date,
                    }))
                  );
                  flashBulk(`Saved ${matched.length} benchmark snapshot(s) to research notes.`);
                }}
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Add to research
              </Button>
              <Button
                variant="primary"
                size="xs"
                disabled={selectedIds.length < 2 || selectedIds.length > 4}
                title={selectedIds.length < 2 || selectedIds.length > 4 ? "Select 2 to 4 benchmarks to compare" : "Compare selected in side drawer"}
                onClick={() => setDrawerIds(selectedIds.slice(0, 4))}
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                Compare ({Math.min(4, selectedIds.length)})
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => void launchQuickVisualForIds(selectedIds)}
              >
                <BarChart2 className="h-3.5 w-3.5" />
                Quick visual
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() =>
                  exportCsv(
                    allItems.filter((i) => selectedIds.includes(i.id)),
                    `benchmarkwatcher-selected-${range.toLowerCase()}.csv`
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                Export selected
              </Button>
              <Button variant="ghost" size="xs" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
            </div>
          </div>
        )}

        {bulkNotice && (
          <div className="bw-popover-in rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--bw-accent)]">
            {bulkNotice}
          </div>
        )}

        {/* Data Surface: TanStack Table OR Customizable Cards */}
        {layout === "table" ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  {table.getHeaderGroups().map((hg) => (
                    <tr
                      key={hg.id}
                      className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--bw-ink-muted)]"
                    >
                      {hg.headers.map((header) => {
                        const canSort = header.column.getCanSort();
                        const sorted = header.column.getIsSorted();
                        const sortIdx = header.column.getSortIndex();
                        const rightAlign = ["price", "change", "change_percent", "sparkline", "date"].includes(
                          header.column.id
                        );
                        return (
                          <th
                            key={header.id}
                            className={cn(
                              "px-3 py-2.5 whitespace-nowrap select-none",
                              rightAlign && "text-right"
                            )}
                          >
                            {canSort ? (
                              <button
                                type="button"
                                onClick={header.column.getToggleSortingHandler()}
                                title="Click to sort; Shift+Click to add multi-column sort"
                                className={cn(
                                  "inline-flex items-center gap-1 hover:text-[var(--bw-ink)] cursor-pointer",
                                  rightAlign && "flex-row-reverse"
                                )}
                              >
                                {flexRender(header.column.columnDef.header, header.getContext())}
                                {sorted === "asc" ? (
                                  <ArrowUp className="h-3 w-3 text-[var(--bw-accent)]" />
                                ) : sorted === "desc" ? (
                                  <ArrowDown className="h-3 w-3 text-[var(--bw-accent)]" />
                                ) : (
                                  <ArrowUpDown className="h-3 w-3 opacity-35" />
                                )}
                                {sorting.length > 1 && sortIdx >= 0 && (
                                  <span className="rounded bg-[var(--bw-accent-soft)] px-1 text-[9px] text-[var(--bw-accent)]">
                                    {sortIdx + 1}
                                  </span>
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
                  {sortedRows.length === 0 ? (
                    <tr>
                      <td colSpan={columns.length} className="py-12 text-center text-xs text-[var(--bw-ink-muted)]">
                        No benchmarks match your current filter.
                      </td>
                    </tr>
                  ) : (
                    sortedRows.map((row, idx) => {
                      const isFocused = idx === focusedRowIdx;
                      const isSelected = selectedIds.includes(row.original.id);
                      return (
                        <tr
                          key={row.id}
                          onClick={() => setFocusedRowIdx(idx)}
                          className={cn(
                            "transition-colors duration-100",
                            isSelected
                              ? "bg-[var(--bw-accent-soft)]/60"
                              : isFocused
                              ? "bg-[var(--bw-surface-muted)]/70"
                              : "hover:bg-[var(--bw-surface-muted)]/40"
                          )}
                        >
                          {row.getVisibleCells().map((cell) => (
                            <td
                              key={cell.id}
                              className={cn("px-3", density === "compact" ? "py-1.5" : "py-2.5")}
                            >
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </td>
                          ))}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <div
            className={cn(
              "grid gap-3",
              cardSettings.style === "minimal"
                ? "grid-cols-1"
                : cardSettings.cols === "2"
                ? "grid-cols-1 sm:grid-cols-2"
                : cardSettings.cols === "3"
                ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                : cardSettings.cols === "4"
                ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                : cardSettings.style === "dense"
                ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
            )}
          >
            {sortedCardData.map((item) =>
              cardSettings.style === "minimal" ? (
                <Card
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:border-[var(--bw-border-strong)]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      aria-label={isWatched(item.id) ? `Remove ${item.name} from watchlist` : `Watch ${item.name}`}
                      onClick={() => toggleWatchlist(item.id)}
                      className="text-[var(--bw-ink-subtle)] hover:text-[var(--bw-accent)] cursor-pointer"
                    >
                      <Star
                        className="h-3.5 w-3.5"
                        fill={isWatched(item.id) ? "currentColor" : "none"}
                        style={isWatched(item.id) ? { color: "var(--bw-accent)" } : undefined}
                      />
                    </button>
                    <Link
                      href={`/commodity/${item.id}`}
                      onClick={(e) => openBenchmark(e, item.id)}
                      className="truncate text-sm font-semibold text-[var(--bw-ink)] hover:text-[var(--bw-accent)] hover:underline"
                    >
                      {item.name}
                    </Link>
                    {cardSettings.showCategory && <Badge className="capitalize">{item.category}</Badge>}
                    {cardSettings.showFreq && <Badge className="capitalize">{item.frequency}</Badge>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="bw-num text-sm font-semibold text-[var(--bw-ink)]">
                      {formatPrice(item.price, 2)} <span className="text-[11px] font-normal text-[var(--bw-ink-muted)]">{item.currency}</span>
                    </span>
                    {cardSettings.showPct && <DeltaBadge percent={item.change_percent} />}
                    {cardSettings.showDate && <span className="bw-date hidden text-[11px] text-[var(--bw-ink-muted)] sm:inline">{item.date || "—"}</span>}
                  </div>
                </Card>
              ) : (
                <Card
                  key={item.id}
                  className={cn(
                    "bw-pressable flex flex-col justify-between gap-3 transition-colors hover:border-[var(--bw-border-strong)]",
                    cardSettings.style === "dense" ? "p-3" : "p-4"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/commodity/${item.id}`}
                        onClick={(e) => openBenchmark(e, item.id)}
                        className="block truncate text-sm font-semibold text-[var(--bw-ink)] hover:text-[var(--bw-accent)] hover:underline"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--bw-ink-muted)]">
                        {cardSettings.showCategory && <span className="capitalize">{item.category}</span>}
                        {cardSettings.showFreq && <span>· {item.frequency}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={isWatched(item.id) ? `Remove ${item.name} from watchlist` : `Watch ${item.name}`}
                      onClick={() => toggleWatchlist(item.id)}
                      className="rounded p-1 text-[var(--bw-ink-subtle)] hover:bg-[var(--bw-surface-muted)] hover:text-[var(--bw-accent)] cursor-pointer"
                    >
                      <Star
                        className="h-3.5 w-3.5"
                        fill={isWatched(item.id) ? "currentColor" : "none"}
                        style={isWatched(item.id) ? { color: "var(--bw-accent)" } : undefined}
                      />
                    </button>
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <div className="bw-num text-xl font-semibold text-[var(--bw-ink)]">
                        {formatPrice(item.price, 2)}
                      </div>
                      {cardSettings.showUnit && (
                        <div className="text-[11px] text-[var(--bw-ink-muted)]">
                          {item.currency} / {item.unit || "unit"}
                        </div>
                      )}
                    </div>
                    <Sparkline
                      points={item.sparkline}
                      changePercent={item.change_percent}
                      width={cardSettings.style === "dense" ? 72 : 92}
                      height={26}
                      style={sparkStyle}
                    />
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--bw-border)] pt-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      {cardSettings.showPct && <DeltaBadge percent={item.change_percent} />}
                      {cardSettings.showAbs && (
                        <span className="bw-num text-[var(--bw-ink-muted)]">
                          {formatSignedDelta(item.change, 2)}
                        </span>
                      )}
                    </div>
                    {cardSettings.showDate && (
                      <span className="bw-date text-[var(--bw-ink-muted)]">{item.date || "—"}</span>
                    )}
                  </div>
                </Card>
              )
            )}
          </div>
        )}
      </section>

      {/* Slide-over Quick-Detail & Multi-Series Comparison Drawer */}
      <BenchmarkDetailDrawer
        benchmarkIds={drawerIds}
        onClose={() => setDrawerIds([])}
        onOpenQuickVisual={(items) => {
          setQuickVisualItems(items);
          setQuickVisualOpen(true);
        }}
      />

      {/* Quick Visuals & Editorial Graphic Builder */}
      <QuickVisualsDialog
        open={quickVisualOpen}
        onOpenChange={setQuickVisualOpen}
        items={quickVisualItems}
      />
    </div>
  );
}
