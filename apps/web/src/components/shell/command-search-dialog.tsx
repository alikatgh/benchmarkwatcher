"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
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
  const { notes } = usePreferences();
  const [query, setQuery] = React.useState("");
  const [debounced, setDebounced] = React.useState("");

  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 140);
    return () => clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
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
      (n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
    );
  }, [notes, debounced]);

  const grouped = React.useMemo(() => {
    const items = data?.results ?? [];
    return {
      commodities: items.filter((i) => i.kind === "commodity"),
      datasets: items.filter((i) => i.kind === "dataset"),
      pages: items.filter((i) => i.kind === "page" || i.kind === "reference" || i.kind === "company"),
    };
  }, [data]);

  function navigate(href: string) {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="workspace-command-search"
        className="w-[min(620px,calc(100vw-2rem))] overflow-hidden p-0"
        showClose={false}
      >
        <Command shouldFilter={false} className="flex flex-col bg-[var(--bw-surface-elevated)]">
          <div className="flex items-center gap-2.5 border-b border-[var(--bw-border)] px-4 py-3">
            <Search className="h-4 w-4 shrink-0 text-[var(--bw-ink-muted)]" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Search benchmarks, datasets, countries, companies, or pages…"
              aria-label="Search workspace"
              className="w-full bg-transparent text-sm text-[var(--bw-ink)] placeholder:text-[var(--bw-ink-subtle)] focus:outline-none"
            />
            <kbd className="hidden rounded border border-[var(--bw-border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--bw-ink-muted)] sm:inline-block">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[420px] overflow-y-auto p-2">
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

            {!isFetching &&
              !isError &&
              grouped.commodities.length === 0 &&
              grouped.datasets.length === 0 &&
              grouped.pages.length === 0 &&
              matchingNotes.length === 0 && (
                <Command.Empty className="py-10 text-center text-xs text-[var(--bw-ink-muted)]">
                  No matching benchmarks or pages for &ldquo;{debounced}&rdquo;.
                </Command.Empty>
              )}

            {grouped.commodities.length > 0 && (
              <Command.Group
                heading="Commodity benchmarks"
                className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-[var(--bw-ink-muted)]"
              >
                {grouped.commodities.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => navigate(item.href)}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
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

            {grouped.datasets.length > 0 && (
              <Command.Group
                heading="Public library datasets"
                className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-[var(--bw-ink-muted)]"
              >
                {grouped.datasets.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => navigate(item.href)}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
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
              <Command.Group
                heading="Local research notes"
                className="mb-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-[var(--bw-ink-muted)]"
              >
                {matchingNotes.map((note) => (
                  <Command.Item
                    key={note.id}
                    value={note.id}
                    onSelect={() => navigate(note.commodityId ? `/commodity/${note.commodityId}` : "/")}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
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
              <Command.Group
                heading="Workspace & catalog"
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-[var(--bw-ink-muted)]"
              >
                {grouped.pages.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => navigate(item.href)}
                    className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm text-[var(--bw-ink)] aria-selected:bg-[var(--bw-surface-muted)] cursor-pointer"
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
            <span>{isFetching ? "Searching…" : "Use ↑↓ to move, Enter to open"}</span>
            <span>Historical reference catalog</span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
