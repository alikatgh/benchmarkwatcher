"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  Database,
  FileText,
  Globe,
  Search,
} from "lucide-react";
import { api, type SearchResultItem } from "@benchmarkwatcher/api-client";
import { Badge, Dialog, DialogContent, usePreferences } from "@benchmarkwatcher/ui";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function ResultIcon({ kind }: { kind: SearchResultItem["kind"] }) {
  switch (kind) {
    case "commodity":
      return <BarChart3 className="h-4 w-4 shrink-0 text-[var(--bw-accent)]" />;
    case "dataset":
      return <Database className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />;
    case "company":
      return <Building2 className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />;
    case "reference":
      return <Globe className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />;
    default:
      return <BookOpen className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />;
  }
}

export function CommandSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { notes } = usePreferences();
  const [query, setQuery] = React.useState("");
  const [debounced, setDebounced] = React.useState("");

  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 150);
    return () => clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
        return;
      }
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !open && !isEditableElement(e.target)) {
        e.preventDefault();
        onOpenChange(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ["unified-search", debounced],
    queryFn: () => api.search(debounced),
    enabled: open,
  });

  const matchingNotes = React.useMemo(() => {
    if (!debounced) return notes.slice(0, 4);
    const q = debounced.toLowerCase();
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        (n.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [notes, debounced]);

  const grouped = React.useMemo(() => {
    const items = data?.results ?? [];
    return {
      commodities: items.filter((i) => i.kind === "commodity"),
      companies: items.filter((i) => i.kind === "company"),
      references: items.filter((i) => i.kind === "reference"),
      datasets: items.filter((i) => i.kind === "dataset"),
      pages: items.filter((i) => i.kind === "page"),
    };
  }, [data]);

  function selectResult(item: SearchResultItem) {
    onOpenChange(false);
    setQuery("");
    if (item.kind === "commodity" && pathname === "/" && item.href.startsWith("/commodity/")) {
      const slug = item.href.replace("/commodity/", "");
      window.dispatchEvent(new CustomEvent("bw:open-benchmark-drawer", { detail: { id: slug } }));
      return;
    }
    router.push(item.href);
  }

  function navigate(href: string) {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  }

  const totalCount =
    grouped.commodities.length +
    grouped.companies.length +
    grouped.references.length +
    grouped.datasets.length +
    grouped.pages.length +
    matchingNotes.length;

  const groupHeadingClass =
    "mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.07em] [&_[cmdk-group-heading]]:text-[var(--bw-ink-muted)]";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="workspace-command-search"
        className="w-[min(640px,calc(100vw-2rem))] overflow-hidden p-0"
        showClose={false}
      >
        <Command shouldFilter={false} className="flex flex-col bg-[var(--bw-surface-elevated)]">
          <div className="flex items-center gap-2.5 border-b border-[var(--bw-border)] px-4 py-3">
            <Search className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Search benchmarks, SEC companies, countries, datasets, or notes…"
              aria-label="Search workspace"
              className="w-full bg-transparent text-sm text-[var(--bw-ink)] placeholder:text-[var(--bw-ink-subtle)] focus:outline-none"
            />
            {isFetching && (
              <span
                className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-[var(--bw-border-strong)] border-t-[var(--bw-accent)]"
                aria-label="Searching"
              />
            )}
            <kbd className="hidden rounded border border-[var(--bw-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--bw-ink-muted)] sm:inline-block">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[440px] overflow-y-auto p-2">
            {isError && (
              <div className="flex items-center justify-between rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3 py-2.5 text-xs text-[var(--bw-ink-muted)]">
                <span>Search index could not be reached.</span>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="font-medium text-[var(--bw-accent)] hover:underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {!isFetching && !isError && totalCount === 0 && (
              <Command.Empty className="py-10 text-center text-xs text-[var(--bw-ink-muted)]">
                No matching benchmarks, companies, or series for &ldquo;{debounced}&rdquo;.
              </Command.Empty>
            )}

            {grouped.commodities.length > 0 && (
              <Command.Group heading="Commodity benchmarks" className={groupHeadingClass}>
                {grouped.commodities.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => selectResult(item)}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] transition-colors aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ResultIcon kind={item.kind} />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{item.title}</div>
                        <div className="truncate text-xs text-[var(--bw-ink-muted)]">{item.subtitle}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="bw-num text-xs font-medium text-[var(--bw-ink)]">{item.meta}</span>
                      <Badge>{item.badge}</Badge>
                    </div>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {grouped.companies.length > 0 && (
              <Command.Group heading="SEC companies" className={groupHeadingClass}>
                {grouped.companies.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => selectResult(item)}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] transition-colors aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ResultIcon kind={item.kind} />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{item.title}</div>
                        <div className="truncate text-xs text-[var(--bw-ink-muted)]">{item.subtitle}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="bw-num text-xs text-[var(--bw-ink-muted)]">{item.meta}</span>
                      <Badge>{item.badge}</Badge>
                    </div>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {grouped.references.length > 0 && (
              <Command.Group heading="Global references & series" className={groupHeadingClass}>
                {grouped.references.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => selectResult(item)}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] transition-colors aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ResultIcon kind={item.kind} />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{item.title}</div>
                        <div className="truncate text-xs text-[var(--bw-ink-muted)]">{item.subtitle}</div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="bw-num text-xs text-[var(--bw-ink-muted)]">{item.meta}</span>
                      <Badge>{item.badge}</Badge>
                    </div>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {grouped.datasets.length > 0 && (
              <Command.Group heading="Public library datasets & series" className={groupHeadingClass}>
                {grouped.datasets.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => selectResult(item)}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] transition-colors aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ResultIcon kind={item.kind} />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{item.title}</div>
                        <div className="truncate text-xs text-[var(--bw-ink-muted)]">{item.subtitle}</div>
                      </div>
                    </div>
                    <span className="bw-num shrink-0 text-xs text-[var(--bw-ink-muted)]">{item.meta}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {matchingNotes.length > 0 && (
              <Command.Group heading="Local research notes" className={groupHeadingClass}>
                {matchingNotes.map((note) => (
                  <Command.Item
                    key={note.id}
                    value={note.id}
                    onSelect={() => navigate(note.commodityId ? `/commodity/${note.commodityId}` : "/?workspace=research")}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] transition-colors aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{note.title}</div>
                        <div className="truncate text-xs text-[var(--bw-ink-muted)]">{note.body}</div>
                      </div>
                    </div>
                    <span className="bw-date text-[11px] text-[var(--bw-ink-muted)]">{note.updatedAt}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {grouped.pages.length > 0 && (
              <Command.Group heading="Workspace & catalog" className={groupHeadingClass}>
                {grouped.pages.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => selectResult(item)}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] transition-colors aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ResultIcon kind={item.kind} />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{item.title}</div>
                        <div className="truncate text-xs text-[var(--bw-ink-muted)]">{item.subtitle}</div>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--bw-ink-muted)]" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>

          <div className="flex items-center justify-between border-t border-[var(--bw-border)] bg-[var(--bw-surface)] px-4 py-2 text-[11px] text-[var(--bw-ink-muted)]">
            <span>{isFetching ? "Searching…" : "Use ↑↓ to move, Enter to open · Press / anytime"}</span>
            <span className="font-mono text-[10px]">
              {pathname === "/" ? "Benchmarks open in drawer" : "Historical reference catalog"}
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
