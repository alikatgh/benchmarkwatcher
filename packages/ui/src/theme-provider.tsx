"use client";

import * as React from "react";

export type ConcreteThemeName = "light" | "dark" | "mono-light" | "mono-dark" | "bloomberg" | "ft";
export type ThemeName = "system" | ConcreteThemeName;
export type MarketPalette = "western" | "asian" | "monochrome";
export type LayoutView = "table" | "cards";
export type RowDensity = "comfortable" | "compact";
export type ResearchStatus = "to-review" | "in-progress" | "reviewed";

export interface ThemeMeta {
  id: ThemeName;
  label: string;
  subtitle: string;
  dark: boolean;
  previewBg: string;
  previewInk: string;
  previewAccent: string;
}

export const THEMES: ThemeMeta[] = [
  { id: "system", label: "System", subtitle: "Device appearance", dark: false, previewBg: "linear-gradient(135deg, #ede9e3 50%, #131820 50%)", previewInk: "#0f5499", previewAccent: "#2ea7b3" },
  { id: "light", label: "Light", subtitle: "Warm cream", dark: false, previewBg: "#ede9e3", previewInk: "#262320", previewAccent: "#0f5499" },
  { id: "dark", label: "Dark", subtitle: "Low light", dark: true, previewBg: "#131820", previewInk: "#ece9e3", previewAccent: "#2ea7b3" },
  { id: "mono-light", label: "Mono light", subtitle: "Black on white", dark: false, previewBg: "#f3f3f3", previewInk: "#0a0a0a", previewAccent: "#111111" },
  { id: "mono-dark", label: "Mono dark", subtitle: "White on black", dark: true, previewBg: "#0b0b0b", previewInk: "#ffffff", previewAccent: "#ffffff" },
  { id: "bloomberg", label: "Terminal", subtitle: "Amber on black", dark: true, previewBg: "#0d1014", previewInk: "#ff9f38", previewAccent: "#ff9f38" },
  { id: "ft", label: "Paper", subtitle: "Warm paper", dark: false, previewBg: "#f6e7d8", previewInk: "#33302e", previewAccent: "#990f3d" },
];

export const MARKET_PALETTES: Array<{ id: MarketPalette; label: string; detail: string }> = [
  { id: "western", label: "Green up", detail: "▲ Teal/Green · ▼ Claret/Red" },
  { id: "asian", label: "Red up", detail: "▲ Claret/Red · ▼ Teal/Green" },
  { id: "monochrome", label: "Neutral", detail: "▲ / ▼ Monochrome" },
];

export interface LinkedBenchmarkSnapshot {
  id: string;
  name: string;
  price?: number | null;
  currency?: string;
  unit?: string;
  date?: string | null;
}

export interface ResearchNote {
  id: string;
  title: string;
  body: string;
  status?: ResearchStatus;
  tags?: string[];
  citations?: string[];
  commodityId?: string;
  linkedBenchmarks?: LinkedBenchmarkSnapshot[];
  updatedAt: string;
}

interface PreferencesContextValue {
  theme: ThemeName;
  resolvedTheme: ConcreteThemeName;
  market: MarketPalette;
  layout: LayoutView;
  density: RowDensity;
  reducedMotion: boolean;
  watchlist: string[];
  notes: ResearchNote[];
  setTheme: (theme: ThemeName) => void;
  toggleLightDark: () => void;
  setMarket: (market: MarketPalette) => void;
  setLayout: (layout: LayoutView) => void;
  setDensity: (density: RowDensity) => void;
  setReducedMotion: (reduced: boolean) => void;
  toggleWatchlist: (id: string) => void;
  watchMany: (ids: string[]) => void;
  isWatched: (id: string) => boolean;
  saveNote: (note: Omit<ResearchNote, "id" | "updatedAt"> & { id?: string }) => void;
  deleteNote: (id: string) => void;
  importNotes: (incoming: ResearchNote[]) => number;
  addBenchmarksToResearch: (items: LinkedBenchmarkSnapshot[]) => void;
}

const PreferencesContext = React.createContext<PreferencesContextValue | null>(null);

const DARK_THEMES = new Set<ConcreteThemeName>(["dark", "mono-dark", "bloomberg"]);

function resolveTheme(theme: ThemeName): ConcreteThemeName {
  if (theme !== "system") return theme;
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

function applyDocumentPreferences(
  theme: ThemeName,
  market: MarketPalette,
  reducedMotion: boolean,
  density: RowDensity
): ConcreteThemeName {
  const concrete = resolveTheme(theme);
  if (typeof document === "undefined") return concrete;
  const root = document.documentElement;
  root.dataset.theme = concrete;
  root.dataset.themePreference = theme;
  root.dataset.market = market;
  root.dataset.density = density;
  if (reducedMotion) {
    root.dataset.reducedMotion = "true";
  } else {
    delete root.dataset.reducedMotion;
  }
  root.classList.toggle("dark", DARK_THEMES.has(concrete));
  return concrete;
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<ThemeName>("system");
  const [resolvedTheme, setResolvedTheme] = React.useState<ConcreteThemeName>("light");
  const [market, setMarketState] = React.useState<MarketPalette>("western");
  const [layout, setLayoutState] = React.useState<LayoutView>("table");
  const [density, setDensityState] = React.useState<RowDensity>("comfortable");
  const [reducedMotion, setReducedMotionState] = React.useState<boolean>(false);
  const [watchlist, setWatchlist] = React.useState<string[]>([]);
  const [notes, setNotes] = React.useState<ResearchNote[]>([]);

  React.useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("theme") as ThemeName | null;
      const savedMarket = localStorage.getItem("market-theme") as MarketPalette | null;
      const savedLayout = localStorage.getItem("bw-layout") as LayoutView | null;
      const savedDensity = localStorage.getItem("bw-density") as RowDensity | null;
      const savedReduced = localStorage.getItem("bw-reduced-motion") === "true";
      const savedWatch = localStorage.getItem("bw-watchlist") || localStorage.getItem("bw.watchlist.v1");
      const savedNotes = localStorage.getItem("bw-notes");

      const nextTheme: ThemeName =
        savedTheme && THEMES.some((t) => t.id === savedTheme) ? savedTheme : "system";
      const nextMarket: MarketPalette =
        savedMarket && ["western", "asian", "monochrome"].includes(savedMarket) ? savedMarket : "western";
      const nextDensity: RowDensity =
        savedDensity === "compact" || savedDensity === "comfortable" ? savedDensity : "comfortable";

      setThemeState(nextTheme);
      setMarketState(nextMarket);
      setDensityState(nextDensity);
      setReducedMotionState(savedReduced);
      if (savedLayout === "table" || savedLayout === "cards") setLayoutState(savedLayout);
      if (savedWatch) {
        const parsed = JSON.parse(savedWatch);
        if (Array.isArray(parsed)) setWatchlist(parsed);
      }
      if (savedNotes) {
        const parsed = JSON.parse(savedNotes);
        if (Array.isArray(parsed)) setNotes(parsed);
      }
      const concrete = applyDocumentPreferences(nextTheme, nextMarket, savedReduced, nextDensity);
      setResolvedTheme(concrete);
    } catch {
      // ignore storage quota / privacy mode failures
    }
  }, []);

  // Live OS prefers-color-scheme tracking when theme === "system"
  React.useEffect(() => {
    if (theme !== "system" || typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const concrete = applyDocumentPreferences("system", market, reducedMotion, density);
      setResolvedTheme(concrete);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [theme, market, reducedMotion, density]);

  // Cross-tab storage sync
  React.useEffect(() => {
    function onStorage(e: StorageEvent) {
      try {
        if (e.key === "theme" && e.newValue && THEMES.some((t) => t.id === e.newValue)) {
          const next = e.newValue as ThemeName;
          setThemeState(next);
          setResolvedTheme(applyDocumentPreferences(next, market, reducedMotion, density));
        } else if (e.key === "market-theme" && e.newValue) {
          const next = e.newValue as MarketPalette;
          setMarketState(next);
          setResolvedTheme(applyDocumentPreferences(theme, next, reducedMotion, density));
        } else if (e.key === "bw-watchlist" && e.newValue) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setWatchlist(parsed);
        } else if (e.key === "bw-notes" && e.newValue) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setNotes(parsed);
        }
      } catch {}
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [theme, market, reducedMotion, density]);

  const setTheme = React.useCallback(
    (next: ThemeName) => {
      setThemeState(next);
      setResolvedTheme(applyDocumentPreferences(next, market, reducedMotion, density));
      try {
        localStorage.setItem("theme", next);
      } catch {}
    },
    [market, reducedMotion, density]
  );

  const toggleLightDark = React.useCallback(() => {
    setTheme(DARK_THEMES.has(resolvedTheme) ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  const setMarket = React.useCallback(
    (next: MarketPalette) => {
      setMarketState(next);
      setResolvedTheme(applyDocumentPreferences(theme, next, reducedMotion, density));
      try {
        localStorage.setItem("market-theme", next);
      } catch {}
    },
    [theme, reducedMotion, density]
  );

  const setLayout = React.useCallback((next: LayoutView) => {
    setLayoutState(next);
    try {
      localStorage.setItem("bw-layout", next);
    } catch {}
  }, []);

  const setDensity = React.useCallback(
    (next: RowDensity) => {
      setDensityState(next);
      applyDocumentPreferences(theme, market, reducedMotion, next);
      try {
        localStorage.setItem("bw-density", next);
      } catch {}
    },
    [theme, market, reducedMotion]
  );

  const setReducedMotion = React.useCallback(
    (next: boolean) => {
      setReducedMotionState(next);
      applyDocumentPreferences(theme, market, next, density);
      try {
        localStorage.setItem("bw-reduced-motion", next ? "true" : "false");
      } catch {}
    },
    [theme, market, density]
  );

  const toggleWatchlist = React.useCallback((id: string) => {
    setWatchlist((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem("bw-watchlist", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const watchMany = React.useCallback((ids: string[]) => {
    setWatchlist((prev) => {
      const merged = Array.from(new Set([...prev, ...ids]));
      try {
        localStorage.setItem("bw-watchlist", JSON.stringify(merged));
      } catch {}
      return merged;
    });
  }, []);

  const isWatched = React.useCallback((id: string) => watchlist.includes(id), [watchlist]);

  const saveNote = React.useCallback(
    (input: Omit<ResearchNote, "id" | "updatedAt"> & { id?: string }) => {
      setNotes((prev) => {
        const now = new Date().toISOString().slice(0, 10);
        const next: ResearchNote[] = input.id
          ? prev.map((n) =>
              n.id === input.id
                ? {
                    ...n,
                    ...input,
                    status: input.status ?? n.status ?? "to-review",
                    tags: input.tags ?? n.tags ?? [],
                    citations: input.citations ?? n.citations ?? [],
                    updatedAt: now,
                  }
                : n
            )
          : [
              {
                id: `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                title: input.title,
                body: input.body,
                status: input.status ?? "to-review",
                tags: input.tags ?? [],
                citations: input.citations ?? [],
                commodityId: input.commodityId,
                linkedBenchmarks: input.linkedBenchmarks ?? [],
                updatedAt: now,
              },
              ...prev,
            ];
        try {
          localStorage.setItem("bw-notes", JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    []
  );

  const deleteNote = React.useCallback((id: string) => {
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      try {
        localStorage.setItem("bw-notes", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const importNotes = React.useCallback((incoming: ResearchNote[]) => {
    let added = 0;
    setNotes((prev) => {
      const existingIds = new Set(prev.map((n) => n.id));
      const clean = incoming
        .filter((n) => n && typeof n.title === "string" && n.title.trim())
        .map((n) => ({
          id: existingIds.has(n.id) ? `note-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` : n.id || `note-${Date.now().toString(36)}`,
          title: n.title.trim(),
          body: String(n.body || ""),
          status: (n.status && ["to-review", "in-progress", "reviewed"].includes(n.status) ? n.status : "to-review") as ResearchStatus,
          tags: Array.isArray(n.tags) ? n.tags.map(String) : [],
          citations: Array.isArray(n.citations) ? n.citations.map(String) : [],
          commodityId: n.commodityId,
          linkedBenchmarks: Array.isArray(n.linkedBenchmarks) ? n.linkedBenchmarks : [],
          updatedAt: n.updatedAt || new Date().toISOString().slice(0, 10),
        }));
      added = clean.length;
      const merged = [...clean, ...prev];
      try {
        localStorage.setItem("bw-notes", JSON.stringify(merged));
      } catch {}
      return merged;
    });
    return added;
  }, []);

  const addBenchmarksToResearch = React.useCallback(
    (items: LinkedBenchmarkSnapshot[]) => {
      if (items.length === 0) return;
      const title =
        items.length === 1
          ? `${items[0].name} observation note`
          : `Comparison: ${items.map((i) => i.name).slice(0, 3).join(", ")}${items.length > 3 ? ` +${items.length - 3}` : ""}`;
      const body = items
        .map(
          (i) =>
            `${i.name}: ${i.price != null ? i.price : "—"} ${i.currency || ""} ${i.unit ? `/ ${i.unit}` : ""}${i.date ? ` (as of ${i.date})` : ""}`.trim()
        )
        .join("\n");
      saveNote({
        title,
        body,
        status: "to-review",
        tags: items.length > 1 ? ["comparison"] : ["benchmark"],
        commodityId: items[0].id,
        linkedBenchmarks: items,
      });
    },
    [saveNote]
  );

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        resolvedTheme,
        market,
        layout,
        density,
        reducedMotion,
        watchlist,
        notes,
        setTheme,
        toggleLightDark,
        setMarket,
        setLayout,
        setDensity,
        setReducedMotion,
        toggleWatchlist,
        watchMany,
        isWatched,
        saveNote,
        deleteNote,
        importNotes,
        addBenchmarksToResearch,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = React.useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return ctx;
}

/** Inline boot script executed before hydration to eliminate theme & motion flash. */
export const THEME_BOOT_SCRIPT = `
(function(){
  try {
    var pref = localStorage.getItem('theme') || 'system';
    var t = pref;
    if (pref === 'system') {
      t = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    }
    var m = localStorage.getItem('market-theme') || 'western';
    var d = localStorage.getItem('bw-density') || 'comfortable';
    var rm = localStorage.getItem('bw-reduced-motion') === 'true';
    var r = document.documentElement;
    r.dataset.theme = t;
    r.dataset.themePreference = pref;
    r.dataset.market = m;
    r.dataset.density = d;
    if (rm) r.dataset.reducedMotion = 'true';
    if (t === 'dark' || t === 'mono-dark' || t === 'bloomberg') r.classList.add('dark');
  } catch (e) {}
})();
`;
