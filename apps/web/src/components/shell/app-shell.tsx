"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Building2,
  Database,
  Download,
  FileText,
  Globe,
  History,
  Menu,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  Star,
  Sun,
  Trash2,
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
} from "@benchmarkwatcher/ui";
import { DisplaySettingsDialog } from "./display-settings-dialog";
import { CommandSearchDialog } from "./command-search-dialog";

const NAV_WORKSPACE = [
  { href: "/", label: "Benchmarks", icon: BarChart3 },
  { href: "/data", label: "Country data", icon: Database },
  { href: "/companies", label: "Companies", icon: Building2 },
  { href: "/references", label: "Global references", icon: Globe },
  { href: "/workspace", label: "Company research", icon: FileText },
];

const NAV_CATEGORIES = [
  { href: "/?category=energy#benchmarks", label: "Energy" },
  { href: "/?category=metal#benchmarks", label: "Metals" },
  { href: "/?category=precious#benchmarks", label: "Precious metals" },
  { href: "/?category=agriculture#benchmarks", label: "Agriculture" },
  { href: "/?category=index#benchmarks", label: "Indices" },
];

const NAV_CATALOG = [
  { href: "/sources", label: "Source catalog", icon: BookOpen },
  { href: "/changelog", label: "What’s new", icon: History },
  { href: "/blog", label: "Guides & blog", icon: NotebookPen },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleLightDark, watchlist, notes, saveNote, deleteNote } = usePreferences();
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [notesOpen, setNotesOpen] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [noteTitle, setNoteTitle] = React.useState("");
  const [noteBody, setNoteBody] = React.useState("");

  const isDark = theme === "dark" || theme === "mono-dark" || theme === "bloomberg";

  function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) return;
    saveNote({ title: noteTitle.trim(), body: noteBody.trim() });
    setNoteTitle("");
    setNoteBody("");
  }

  function exportNotesBackup() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), watchlist, notes }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `benchmarkwatcher-local-notes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-6 px-3 py-4">
      <div className="space-y-6">
        <div>
          <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--bw-ink-subtle)]">
            Workspace
          </p>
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
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                    active
                      ? "bg-[var(--bw-accent-soft)] text-[var(--bw-accent)]"
                      : "text-[var(--bw-ink)] hover:bg-[var(--bw-surface-muted)]"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}

            <Link
              href="/?view=watchlist#benchmarks"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium text-[var(--bw-ink)] hover:bg-[var(--bw-surface-muted)]"
            >
              <span className="flex items-center gap-2.5">
                <Star className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />
                <span>Watchlist</span>
              </span>
              <Badge className="bw-num">{watchlist.length}</Badge>
            </Link>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setNotesOpen(true);
              }}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-[var(--bw-ink)] hover:bg-[var(--bw-surface-muted)] cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <NotebookPen className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />
                <span>Local notes</span>
              </span>
              <Badge className="bw-num">{notes.length}</Badge>
            </button>
          </nav>
        </div>

        <div>
          <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--bw-ink-subtle)]">
            Commodities
          </p>
          <nav aria-label="Commodity categories" className="space-y-0.5">
            {NAV_CATEGORIES.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-2.5 py-1.5 text-[13px] text-[var(--bw-ink-muted)] transition-colors hover:bg-[var(--bw-surface-muted)] hover:text-[var(--bw-ink)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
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
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                  active
                    ? "bg-[var(--bw-accent-soft)] font-medium text-[var(--bw-accent)]"
                    : "text-[var(--bw-ink-muted)] hover:bg-[var(--bw-surface-muted)] hover:text-[var(--bw-ink)]"
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bw-bg)] text-[var(--bw-ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--bw-border)] bg-[var(--bw-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-3 sm:px-5">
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
              variant="ghost"
              size="icon"
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden lg:inline-flex"
              onClick={() => setSidebarCollapsed((v) => !v)}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </Button>

            <Link
              href="/"
              id="brand-home-link"
              className="flex items-center gap-2.5 rounded-md px-1 py-1 text-sm font-semibold tracking-tight text-[var(--bw-ink)]"
            >
              <BrandMark size={24} />
              <span className="font-serif text-[17px] font-semibold tracking-tight">
                BenchmarkWatcher
              </span>
            </Link>
          </div>

          <button
            type="button"
            id="header-search-trigger"
            onClick={() => setSearchOpen(true)}
            className="hidden h-9 w-full max-w-md items-center justify-between gap-2 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-3 text-xs text-[var(--bw-ink-muted)] transition-colors hover:border-[var(--bw-border-strong)] md:flex cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Search benchmarks, countries, companies…</span>
            </span>
            <kbd className="rounded border border-[var(--bw-border)] bg-[var(--bw-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--bw-ink-muted)]">
              ⌘K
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
              className="hidden items-center gap-1.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--bw-ink)] hover:border-[var(--bw-border-strong)] sm:inline-flex"
            >
              <Building2 className="h-3.5 w-3.5 text-[var(--bw-accent)]" />
              <span>Company research</span>
            </Link>
            <Button
              id="quick-theme-toggle"
              variant="ghost"
              size="icon"
              aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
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
        {!sidebarCollapsed && (
          <aside className="hidden w-60 shrink-0 border-r border-[var(--bw-border)] bg-[var(--bw-surface)] lg:block">
            <div className="sticky top-14 h-[calc(100dvh-3.5rem)] overflow-y-auto">
              {sidebarContent}
            </div>
          </aside>
        )}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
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
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--bw-border)] bg-[var(--bw-surface)]">
            <div className="flex h-14 items-center justify-between border-b border-[var(--bw-border)] px-4">
              <span className="font-serif text-base font-semibold">Navigation</span>
              <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
          </div>
        </div>
      )}

      {/* Browser-local Research Notes dialog */}
      <Dialog open={notesOpen} onOpenChange={setNotesOpen}>
        <DialogContent
          id="local-notes-modal"
          title="Browser-local research notes"
          description="Notes and watchlists stay in this browser. Export a portable JSON backup anytime."
          className="w-[min(580px,calc(100vw-2rem))]"
        >
          <form onSubmit={handleSaveNote} className="space-y-3">
            <Input
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title (e.g., Gold vs. Copper 1Y observation check)"
              aria-label="Note title"
            />
            <textarea
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              rows={3}
              placeholder="Record methodology notes, source dates, or unit comparisons…"
              aria-label="Note body"
              className="w-full rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-2.5 text-sm text-[var(--bw-ink)] placeholder:text-[var(--bw-ink-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bw-accent)]"
            />
            <div className="flex items-center justify-between">
              <Button type="button" variant="outline" size="xs" onClick={exportNotesBackup}>
                <Download className="h-3.5 w-3.5" />
                Export JSON backup
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={!noteTitle.trim() || !noteBody.trim()}>
                <Plus className="h-3.5 w-3.5" />
                Save note
              </Button>
            </div>
          </form>

          <div className="mt-5 space-y-2.5 border-t border-[var(--bw-border)] pt-4">
            {notes.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--bw-ink-muted)]">
                No local research notes yet.
              </p>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-medium text-[var(--bw-ink)]">{note.title}</h4>
                    <div className="flex items-center gap-2">
                      <span className="bw-date text-[11px] text-[var(--bw-ink-muted)]">{note.updatedAt}</span>
                      <button
                        type="button"
                        aria-label={`Delete ${note.title}`}
                        onClick={() => deleteNote(note.id)}
                        className="text-[var(--bw-ink-muted)] hover:text-[#990f3d] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[var(--bw-ink-muted)]">
                    {note.body}
                  </p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <DisplaySettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <CommandSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
