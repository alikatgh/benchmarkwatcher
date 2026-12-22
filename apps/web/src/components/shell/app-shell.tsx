"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Building2,
  ChevronLeft,
  Database,
  Download,
  FileText,
  Globe,
  History,
  Keyboard,
  Menu,
  Moon,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Settings2,
  Star,
  Sun,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  Badge,
  BrandMark,
  Button,
  Dialog,
  DialogContent,
  Input,
  cn,
  usePreferences,
  type ResearchNote,
  type ResearchStatus,
} from "@benchmarkwatcher/ui";
import { DisplaySettingsDialog } from "./display-settings-dialog";
import { CommandSearchDialog } from "./command-search-dialog";
import { KeyboardShortcutsDialog } from "./keyboard-shortcuts-dialog";

const NAV_WORKSPACE = [
  { href: "/", label: "Benchmarks", icon: BarChart3 },
  { href: "/data", label: "Country data", icon: Database },
  { href: "/companies", label: "Companies", icon: Building2 },
  { href: "/references", label: "Global references", icon: Globe },
  { href: "/workspace", label: "Company research", icon: FileText },
];

const NAV_CATEGORIES = [
  { href: "/?category=energy#benchmarks", label: "Energy", dot: "#d97706" },
  { href: "/?category=metal#benchmarks", label: "Metals", dot: "#0f5499" },
  { href: "/?category=precious#benchmarks", label: "Precious metals", dot: "#ca8a04" },
  { href: "/?category=agriculture#benchmarks", label: "Agriculture", dot: "#0d7680" },
  { href: "/?category=index#benchmarks", label: "Indices", dot: "#990f3d" },
];

const NAV_CATALOG = [
  { href: "/sources", label: "Source catalog", icon: BookOpen },
  { href: "/changelog", label: "What’s new", icon: History },
  { href: "/blog", label: "Guides & blog", icon: NotebookPen },
];

const STATUS_META: Record<ResearchStatus, { label: string; tone: string }> = {
  "to-review": { label: "To review", tone: "text-[var(--bw-ink-muted)] border-[var(--bw-border)]" },
  "in-progress": { label: "In progress", tone: "text-[var(--bw-accent)] border-[var(--bw-accent)]/40 bg-[var(--bw-accent-soft)]" },
  reviewed: { label: "Reviewed", tone: "text-[var(--bw-delta-up)] border-[var(--bw-delta-up)]/40" },
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    resolvedTheme,
    toggleLightDark,
    watchlist,
    notes,
    saveNote,
    deleteNote,
    importNotes,
  } = usePreferences();

  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const [notesOpen, setNotesOpen] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [scrolled, setScrolled] = React.useState(false);
  const [shortcutLabel, setShortcutLabel] = React.useState("⌘K");

  // Local Research Workspace state inside dialog
  const [editingNoteId, setEditingNoteId] = React.useState<string | null>(null);
  const [noteTitle, setNoteTitle] = React.useState("");
  const [noteBody, setNoteBody] = React.useState("");
  const [noteStatus, setNoteStatus] = React.useState<ResearchStatus>("to-review");
  const [noteTags, setNoteTags] = React.useState("");
  const [noteCitations, setNoteCitations] = React.useState("");
  const [noteFilterQuery, setNoteFilterQuery] = React.useState("");
  const [noteFilterStatus, setNoteFilterStatus] = React.useState<"all" | ResearchStatus>("all");
  const [importNotice, setImportNotice] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const isDark = resolvedTheme === "dark" || resolvedTheme === "mono-dark" || resolvedTheme === "bloomberg";

  // Persist sidebar collapsed state + detect platform shortcut glyph
  React.useEffect(() => {
    try {
      if (localStorage.getItem("bw.sidebar.collapsed.v1") === "true") {
        setSidebarCollapsed(true);
      }
      if (typeof navigator !== "undefined" && !/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)) {
        setShortcutLabel("Ctrl K");
      }
    } catch {}
  }, []);

  function toggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("bw.sidebar.collapsed.v1", next ? "true" : "false");
      } catch {}
      window.dispatchEvent(new CustomEvent("bw:sidebar-change", { detail: { collapsed: next } }));
      return next;
    });
  }

  // Sticky scroll-compacting header with hysteresis (>96 enter, <=20 exit)
  React.useEffect(() => {
    let active = false;
    function onScroll() {
      const y = window.scrollY;
      if (!active && y > 96) {
        active = true;
        setScrolled(true);
      } else if (active && y <= 20) {
        active = false;
        setScrolled(false);
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Global keyboard shortcuts (? shortcuts map, Shift+T light/dark toggle, bw:open-notes event)
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isEditableTarget(e.target)) return;
      if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        toggleLightDark();
      }
    }
    function onOpenNotes() {
      setNotesOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("bw:open-notes", onOpenNotes);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("bw:open-notes", onOpenNotes);
    };
  }, [toggleLightDark]);

  function resetNoteForm() {
    setEditingNoteId(null);
    setNoteTitle("");
    setNoteBody("");
    setNoteStatus("to-review");
    setNoteTags("");
    setNoteCitations("");
  }

  function startEditNote(note: ResearchNote) {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteBody(note.body);
    setNoteStatus(note.status || "to-review");
    setNoteTags((note.tags || []).join(", "));
    setNoteCitations((note.citations || []).join(", "));
  }

  function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) return;
    const tags = noteTags
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const citations = noteCitations
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    saveNote({
      id: editingNoteId || undefined,
      title: noteTitle.trim(),
      body: noteBody.trim(),
      status: noteStatus,
      tags,
      citations,
    });
    resetNoteForm();
  }

  function exportNotesBackup() {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), watchlist, notes }, null, 2)],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `benchmarkwatcher-research-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { notes?: ResearchNote[] } | ResearchNote[];
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.notes) ? parsed.notes : [];
      const count = importNotes(list);
      setImportNotice(`Imported ${count} research note${count === 1 ? "" : "s"}.`);
      setTimeout(() => setImportNotice(null), 4000);
    } catch {
      setImportNotice("Could not parse JSON backup file.");
      setTimeout(() => setImportNotice(null), 4000);
    } finally {
      e.target.value = "";
    }
  }

  const filteredNotes = React.useMemo(() => {
    const q = noteFilterQuery.trim().toLowerCase();
    return notes.filter((n) => {
      const status = n.status || "to-review";
      if (noteFilterStatus !== "all" && status !== noteFilterStatus) return false;
      if (!q) return true;
      return `${n.title} ${n.body} ${(n.tags || []).join(" ")}`.toLowerCase().includes(q);
    });
  }, [notes, noteFilterQuery, noteFilterStatus]);

  function renderSidebarContent(compactRail: boolean) {
    return (
      <div className={cn("flex h-full flex-col justify-between gap-6 py-4", compactRail ? "px-1.5" : "px-3")}>
        <div className="space-y-6">
          <div>
            {!compactRail && <p className="bw-section-hd mb-1.5 px-2.5">Workspace</p>}
            <nav aria-label="Workspace navigation" className="space-y-0.5">
              {NAV_WORKSPACE.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={compactRail ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center rounded-lg text-[13px] font-medium transition-colors duration-150",
                      compactRail ? "justify-center px-0 py-2.5" : "gap-2.5 px-2.5 py-2",
                      active
                        ? "bg-[var(--bw-accent-soft)] text-[var(--bw-accent)]"
                        : "text-[var(--bw-ink)] hover:bg-[var(--bw-surface-muted)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!compactRail && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}

              <Link
                href="/?view=watchlist#benchmarks"
                title={compactRail ? `Watchlist (${watchlist.length})` : undefined}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center rounded-lg text-[13px] font-medium text-[var(--bw-ink)] transition-colors duration-150 hover:bg-[var(--bw-surface-muted)]",
                  compactRail ? "justify-center px-0 py-2.5" : "justify-between gap-2 px-2.5 py-2"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Star className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />
                  {!compactRail && <span>Watchlist</span>}
                </span>
                {!compactRail && <Badge className="bw-num">{watchlist.length}</Badge>}
              </Link>

              <button
                type="button"
                title={compactRail ? `Research notes (${notes.length})` : undefined}
                onClick={() => {
                  setMobileMenuOpen(false);
                  setNotesOpen(true);
                }}
                className={cn(
                  "flex w-full items-center rounded-lg text-left text-[13px] font-medium text-[var(--bw-ink)] transition-colors duration-150 hover:bg-[var(--bw-surface-muted)] cursor-pointer",
                  compactRail ? "justify-center px-0 py-2.5" : "justify-between gap-2 px-2.5 py-2"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <NotebookPen className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />
                  {!compactRail && <span>Research notes</span>}
                </span>
                {!compactRail && <Badge className="bw-num">{notes.length}</Badge>}
              </button>
            </nav>
          </div>

          {!compactRail && (
            <div>
              <p className="bw-section-hd mb-1.5 px-2.5">Explore</p>
              <nav aria-label="Commodity categories" className="space-y-0.5">
                {NAV_CATEGORIES.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-[var(--bw-ink-muted)] transition-colors duration-150 hover:bg-[var(--bw-surface-muted)] hover:text-[var(--bw-ink)]"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: item.dot }}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </Link>
                ))}
              </nav>
            </div>
          )}
        </div>

        <div className="border-t border-[var(--bw-border)] pt-3">
          <nav aria-label="Catalog links" className="space-y-0.5">
            {NAV_CATALOG.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={compactRail ? item.label : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex items-center rounded-lg text-[13px] transition-colors duration-150",
                    compactRail ? "justify-center px-0 py-2" : "gap-2.5 px-2.5 py-1.5",
                    active
                      ? "bg-[var(--bw-accent-soft)] font-medium text-[var(--bw-accent)]"
                      : "text-[var(--bw-ink-muted)] hover:bg-[var(--bw-surface-muted)] hover:text-[var(--bw-ink)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {!compactRail && <span>{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bw-bg)] text-[var(--bw-ink)]">
      <header
        className={cn(
          "sticky top-0 z-40 border-b border-[var(--bw-border)] bg-[var(--bw-surface)]/95 backdrop-blur-sm transition-[height,box-shadow] duration-200",
          scrolled ? "shadow-xs" : ""
        )}
      >
        <div
          className={cn(
            "mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 sm:px-5 transition-[height] duration-200",
            scrolled ? "h-11" : "h-14"
          )}
        >
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open navigation menu"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <Button
              id="bw-sidebar-toggle"
              variant="ghost"
              size="icon"
              aria-expanded={!sidebarCollapsed}
              aria-label={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
              title={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
              className="hidden lg:inline-flex"
              onClick={toggleSidebar}
            >
              <ChevronLeft
                className={cn(
                  "h-4 w-4 transition-transform duration-200",
                  sidebarCollapsed && "rotate-180"
                )}
              />
            </Button>

            <Link
              href="/"
              id="brand-home-link"
              className="flex items-center gap-2.5 rounded-md px-1 py-1 text-sm font-semibold tracking-tight text-[var(--bw-ink)]"
            >
              <BrandMark size={scrolled ? 21 : 24} />
              <span className="font-serif text-[17px] font-semibold tracking-tight">
                BenchmarkWatcher
              </span>
            </Link>
          </div>

          <button
            type="button"
            id="header-search-trigger"
            onClick={() => setSearchOpen(true)}
            className={cn(
              "bw-pressable hidden w-full max-w-md items-center justify-between gap-2 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-3 text-xs text-[var(--bw-ink-muted)] hover:border-[var(--bw-border-strong)] md:flex cursor-pointer",
              scrolled ? "h-8" : "h-9"
            )}
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Search benchmarks, countries, companies…</span>
            </span>
            <kbd className="rounded border border-[var(--bw-border)] bg-[var(--bw-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--bw-ink-muted)]">
              {shortcutLabel}
            </kbd>
          </button>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search workspace"
              className="md:hidden"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="h-4 w-4" />
            </Button>
            <Link
              href="/workspace"
              className="bw-pressable hidden items-center gap-1.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--bw-ink)] hover:border-[var(--bw-border-strong)] sm:inline-flex"
            >
              <Building2 className="h-3.5 w-3.5 text-[var(--bw-accent)]" />
              <span>Company research</span>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="hidden sm:inline-flex"
              onClick={() => setShortcutsOpen(true)}
            >
              <Keyboard className="h-4 w-4" />
            </Button>
            <Button
              id="quick-theme-toggle"
              variant="ghost"
              size="icon"
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
              title={isDark ? "Switch to light theme (Shift+T)" : "Switch to dark theme (Shift+T)"}
              onClick={toggleLightDark}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              id="open-settings-button"
              variant="outline"
              size="sm"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Display</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1600px] flex-1">
        <aside
          className={cn(
            "hidden shrink-0 border-r border-[var(--bw-border)] bg-[var(--bw-surface)] transition-[width] duration-200 lg:block",
            sidebarCollapsed ? "w-[60px]" : "w-56"
          )}
        >
          <div
            className={cn(
              "sticky overflow-y-auto transition-[top,height] duration-200",
              scrolled ? "top-11 h-[calc(100dvh-2.75rem)]" : "top-14 h-[calc(100dvh-3.5rem)]"
            )}
          >
            {renderSidebarContent(sidebarCollapsed)}
          </div>
        </aside>

        <main id="main-content" className="bw-page-enter min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <footer className="border-t border-[var(--bw-border)] bg-[var(--bw-surface)]">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--bw-ink)]">
              <BrandMark size={18} />
              <span>BenchmarkWatcher</span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--bw-ink-muted)]">
              Historical commodity benchmarks, international statistics, and public SEC disclosures.
              Descriptive backward-looking observations only — not real-time market data or investment advice.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--bw-ink-muted)]">
            <Link href="/data" className="hover:text-[var(--bw-ink)] hover:underline">Data library</Link>
            <Link href="/companies" className="hover:text-[var(--bw-ink)] hover:underline">Companies</Link>
            <Link href="/references" className="hover:text-[var(--bw-ink)] hover:underline">Global references</Link>
            <Link href="/sources" className="hover:text-[var(--bw-ink)] hover:underline">Sources</Link>
            <Link href="/workspace" className="hover:text-[var(--bw-ink)] hover:underline">Research workspace</Link>
            <Link href="/help" className="hover:text-[var(--bw-ink)] hover:underline">Help</Link>
            <Link href="/support" className="hover:text-[var(--bw-ink)] hover:underline">Support</Link>
            <Link href="/privacy" className="hover:text-[var(--bw-ink)] hover:underline">Privacy</Link>
            <Link href="/blog" className="hover:text-[var(--bw-ink)] hover:underline">Blog</Link>
            <Link href="/changelog" className="hover:text-[var(--bw-ink)] hover:underline">Changelog</Link>
          </nav>
        </div>
      </footer>

      {/* Mobile slide-over navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="bw-fade-in fixed inset-0 backdrop-blur-[1px]"
            style={{ backgroundColor: "var(--bw-scrim)" }}
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="bw-content-in relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--bw-border)] bg-[var(--bw-surface)] shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-[var(--bw-border)] px-4">
              <span className="font-serif text-base font-semibold">Navigation</span>
              <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderSidebarContent(false)}</div>
          </div>
        </div>
      )}

      {/* Full Browser-Local Research Workspace Dialog */}
      <Dialog open={notesOpen} onOpenChange={setNotesOpen}>
        <DialogContent
          id="local-notes-modal"
          title="Browser-local research workspace"
          description="Track methodology notes, review statuses, tags, citations, and linked benchmark snapshots locally in this browser."
          className="w-[min(700px,calc(100vw-2rem))]"
        >
          <form onSubmit={handleSaveNote} className="space-y-3 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-3.5">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Input
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title (e.g., Gold vs. Copper 1Y observation check)"
                  aria-label="Note title"
                />
              </div>
              <select
                value={noteStatus}
                onChange={(e) => setNoteStatus(e.target.value as ResearchStatus)}
                aria-label="Research status"
                className="h-9 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2.5 text-xs text-[var(--bw-ink)]"
              >
                <option value="to-review">To review</option>
                <option value="in-progress">In progress</option>
                <option value="reviewed">Reviewed</option>
              </select>
            </div>

            <textarea
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              rows={3}
              placeholder="Record methodology notes, source dates, or unit comparisons…"
              aria-label="Note body"
              className="w-full rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5 text-sm text-[var(--bw-ink)] placeholder:text-[var(--bw-ink-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bw-accent)]"
            />

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                value={noteTags}
                onChange={(e) => setNoteTags(e.target.value)}
                placeholder="Tags (comma-separated, e.g., energy, spread)"
                aria-label="Tags"
                className="h-8 text-xs"
              />
              <Input
                value={noteCitations}
                onChange={(e) => setNoteCitations(e.target.value)}
                placeholder="Citation URLs (comma-separated)"
                aria-label="Citations"
                className="h-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Button type="button" variant="outline" size="xs" onClick={exportNotesBackup}>
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </Button>
                <Button type="button" variant="outline" size="xs" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="h-3.5 w-3.5" />
                  Import JSON
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {editingNoteId && (
                  <Button type="button" variant="ghost" size="xs" onClick={resetNoteForm}>
                    Cancel edit
                  </Button>
                )}
                <Button type="submit" variant="primary" size="sm" disabled={!noteTitle.trim() || !noteBody.trim()}>
                  <Plus className="h-3.5 w-3.5" />
                  {editingNoteId ? "Update note" : "Save note"}
                </Button>
              </div>
            </div>
            {importNotice && <p className="text-xs text-[var(--bw-accent)]">{importNotice}</p>}
          </form>

          {/* Search & status filter */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <Input
              value={noteFilterQuery}
              onChange={(e) => setNoteFilterQuery(e.target.value)}
              placeholder="Filter notes by title, body, or tag…"
              className="h-8 w-56 text-xs"
            />
            <div className="flex items-center gap-1">
              {(["all", "to-review", "in-progress", "reviewed"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setNoteFilterStatus(st)}
                  className={cn(
                    "rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors",
                    noteFilterStatus === st
                      ? "border-[var(--bw-accent)] bg-[var(--bw-accent-soft)] text-[var(--bw-accent)]"
                      : "border-[var(--bw-border)] text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                  )}
                >
                  {st === "all" ? `All (${notes.length})` : STATUS_META[st].label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 max-h-[300px] space-y-2.5 overflow-y-auto pr-1">
            {filteredNotes.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--bw-ink-muted)]">
                No matching local research notes.
              </p>
            ) : (
              filteredNotes.map((note) => {
                const st = STATUS_META[note.status || "to-review"];
                return (
                  <div
                    key={note.id}
                    className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-medium text-[var(--bw-ink)]">{note.title}</h4>
                        <span className={cn("rounded border px-1.5 py-0.5 text-[10px] font-medium", st.tone)}>
                          {st.label}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="bw-date text-[11px] text-[var(--bw-ink-muted)]">{note.updatedAt}</span>
                        <button
                          type="button"
                          aria-label={`Edit ${note.title}`}
                          onClick={() => startEditNote(note)}
                          className="rounded p-1 text-[var(--bw-ink-muted)] hover:bg-[var(--bw-surface-muted)] hover:text-[var(--bw-ink)] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${note.title}`}
                          onClick={() => deleteNote(note.id)}
                          className="rounded p-1 text-[var(--bw-ink-muted)] hover:bg-[var(--bw-surface-muted)] hover:text-[#990f3d] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[var(--bw-ink-muted)]">
                      {note.body}
                    </p>
                    {(note.tags?.length || note.linkedBenchmarks?.length || note.citations?.length) ? (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {(note.tags || []).map((tag) => (
                          <Badge key={tag} className="text-[10px]">
                            #{tag}
                          </Badge>
                        ))}
                        {(note.linkedBenchmarks || []).map((bm) => (
                          <Link
                            key={bm.id}
                            href={`/commodity/${bm.id}`}
                            onClick={() => setNotesOpen(false)}
                            className="inline-flex items-center gap-1 rounded border border-[var(--bw-accent)]/30 bg-[var(--bw-accent-soft)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--bw-accent)] hover:underline"
                          >
                            {bm.name}
                          </Link>
                        ))}
                        {(note.citations || []).map((url, idx) => (
                          <a
                            key={idx}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10.5px] text-[var(--bw-accent)] hover:underline"
                          >
                            Citation {idx + 1} ↗
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      <DisplaySettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <CommandSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <KeyboardShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  );
}
