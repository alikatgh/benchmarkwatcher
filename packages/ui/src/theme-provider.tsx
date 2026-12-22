"use client";

import * as React from "react";

export type ThemeName = "light" | "dark" | "mono-light" | "mono-dark" | "bloomberg" | "ft";
export type MarketPalette = "western" | "asian" | "monochrome";
export type LayoutView = "table" | "cards";

export interface ThemeMeta {
  id: ThemeName;
  label: string;
  subtitle: string;
  dark: boolean;
  previewBg: string;
  previewInk: string;
}

export const THEMES: ThemeMeta[] = [
  { id: "light", label: "Light", subtitle: "Warm cream", dark: false, previewBg: "#ede9e3", previewInk: "#262320" },
  { id: "dark", label: "Dark", subtitle: "Low light", dark: true, previewBg: "#131820", previewInk: "#ece9e3" },
  { id: "mono-light", label: "Mono light", subtitle: "Black on white", dark: false, previewBg: "#f3f3f3", previewInk: "#0a0a0a" },
  { id: "mono-dark", label: "Mono dark", subtitle: "White on black", dark: true, previewBg: "#0b0b0b", previewInk: "#ffffff" },
  { id: "bloomberg", label: "Terminal", subtitle: "Amber on black", dark: true, previewBg: "#0d1014", previewInk: "#ff9f38" },
  { id: "ft", label: "Paper", subtitle: "Warm paper", dark: false, previewBg: "#f6e7d8", previewInk: "#33302e" },
];

export const MARKET_PALETTES: Array<{ id: MarketPalette; label: string; detail: string }> = [
  { id: "western", label: "Green up", detail: "▲ Teal/Green · ▼ Claret/Red" },
  { id: "asian", label: "Red up", detail: "▲ Claret/Red · ▼ Teal/Green" },
  { id: "monochrome", label: "Neutral", detail: "▲ / ▼ Monochrome" },
];

export interface ResearchNote {
  id: string;
  title: string;
  body: string;
  commodityId?: string;
  updatedAt: string;
}

interface PreferencesContextValue {
  theme: ThemeName;
  market: MarketPalette;
  layout: LayoutView;
  watchlist: string[];
  notes: ResearchNote[];
  setTheme: (theme: ThemeName) => void;
  toggleLightDark: () => void;
  setMarket: (market: MarketPalette) => void;
  setLayout: (layout: LayoutView) => void;
  toggleWatchlist: (id: string) => void;
  isWatched: (id: string) => boolean;
  saveNote: (note: Omit<ResearchNote, "id" | "updatedAt"> & { id?: string }) => void;
  deleteNote: (id: string) => void;
}

const PreferencesContext = React.createContext<PreferencesContextValue | null>(null);

const DARK_THEMES = new Set<ThemeName>(["dark", "mono-dark", "bloomberg"]);

function applyDocumentTheme(theme: ThemeName, market: MarketPalette) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.market = market;
  root.classList.toggle("dark", DARK_THEMES.has(theme));
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<ThemeName>("light");
  const [market, setMarketState] = React.useState<MarketPalette>("western");
  const [layout, setLayoutState] = React.useState<LayoutView>("table");
  const [watchlist, setWatchlist] = React.useState<string[]>([]);
  const [notes, setNotes] = React.useState<ResearchNote[]>([]);

  React.useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("theme") as ThemeName | null;
      const savedMarket = localStorage.getItem("market-theme") as MarketPalette | null;
      const savedLayout = localStorage.getItem("bw-layout") as LayoutView | null;
      const savedWatch = localStorage.getItem("bw-watchlist");
      const savedNotes = localStorage.getItem("bw-notes");

      let nextTheme: ThemeName = savedTheme && THEMES.some((t) => t.id === savedTheme) ? savedTheme : "light";
      if (!savedTheme && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
        nextTheme = "dark";
      }
      const nextMarket: MarketPalette =
        savedMarket && ["western", "asian", "monochrome"].includes(savedMarket) ? savedMarket : "western";
      setThemeState(nextTheme);
      setMarketState(nextMarket);
      if (savedLayout === "table" || savedLayout === "cards") setLayoutState(savedLayout);
      if (savedWatch) setWatchlist(JSON.parse(savedWatch));
      if (savedNotes) setNotes(JSON.parse(savedNotes));
      applyDocumentTheme(nextTheme, nextMarket);
    } catch {
      // ignore storage quota / privacy mode failures
    }
  }, []);

  const setTheme = React.useCallback(
    (next: ThemeName) => {
      setThemeState(next);
      applyDocumentTheme(next, market);
      try {
        localStorage.setItem("theme", next);
      } catch {}
    },
    [market]
  );

  const toggleLightDark = React.useCallback(() => {
    setTheme(DARK_THEMES.has(theme) ? "light" : "dark");
  }, [theme, setTheme]);

  const setMarket = React.useCallback(
    (next: MarketPalette) => {
      setMarketState(next);
      applyDocumentTheme(theme, next);
      try {
        localStorage.setItem("market-theme", next);
      } catch {}
    },
    [theme]
  );

  const setLayout = React.useCallback((next: LayoutView) => {
    setLayoutState(next);
    try {
      localStorage.setItem("bw-layout", next);
    } catch {}
  }, []);

  const toggleWatchlist = React.useCallback((id: string) => {
    setWatchlist((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem("bw-watchlist", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const isWatched = React.useCallback((id: string) => watchlist.includes(id), [watchlist]);

  const saveNote = React.useCallback(
    (input: Omit<ResearchNote, "id" | "updatedAt"> & { id?: string }) => {
      setNotes((prev) => {
        const now = new Date().toISOString().slice(0, 10);
        const next: ResearchNote[] = input.id
          ? prev.map((n) => (n.id === input.id ? { ...n, ...input, updatedAt: now } : n))
          : [
              {
                id: `note-${Date.now().toString(36)}`,
                title: input.title,
                body: input.body,
                commodityId: input.commodityId,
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

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        market,
        layout,
        watchlist,
        notes,
        setTheme,
        toggleLightDark,
        setMarket,
        setLayout,
        toggleWatchlist,
        isWatched,
        saveNote,
        deleteNote,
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

/** Inline boot script executed before hydration to eliminate theme flash. */
export const THEME_BOOT_SCRIPT = `
(function(){
  try {
    var t = localStorage.getItem('theme');
    if (!t && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) t = 'dark';
    t = t || 'light';
    var m = localStorage.getItem('market-theme') || 'western';
    var r = document.documentElement;
    r.dataset.theme = t;
    r.dataset.market = m;
    if (t === 'dark' || t === 'mono-dark' || t === 'bloomberg') r.classList.add('dark');
  } catch (e) {}
})();
`;
