import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card } from "@benchmarkwatcher/ui";

export const metadata: Metadata = {
  title: "Help",
  description:
    "How BenchmarkWatcher organizes historical commodity benchmarks, public library series, and source-backed SEC company research.",
};

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2 border-b border-[var(--bw-border)] pb-6">
        <Badge>Documentation</Badge>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)]">
          Using BenchmarkWatcher
        </h1>
        <p className="text-sm text-[var(--bw-ink-muted)]">
          Practical instructions for browsing historical reference observations and running source-linked company research.
        </p>
      </header>

      <Card className="space-y-3 p-6">
        <h2 className="font-serif text-lg font-semibold">1. Public benchmarks &amp; data library</h2>
        <p className="text-sm leading-relaxed text-[var(--bw-ink-muted)]">
          All commodity series, World Bank WDI indicators, FAOSTAT agricultural datasets, and SEC
          company disclosure frames are readable without an account. Press <kbd className="rounded border border-[var(--bw-border)] px-1.5 py-0.5 font-mono text-xs">⌘K</kbd> or{" "}
          <kbd className="rounded border border-[var(--bw-border)] px-1.5 py-0.5 font-mono text-xs">Ctrl+K</kbd> anywhere to jump directly to a benchmark or dataset.
        </p>
      </Card>

      <Card className="space-y-3 p-6">
        <h2 className="font-serif text-lg font-semibold">2. Company research &amp; BYOK providers</h2>
        <p className="text-sm leading-relaxed text-[var(--bw-ink-muted)]">
          Inside the <Link href="/workspace" className="text-[var(--bw-accent)] hover:underline">Company Research Workspace</Link>, you can
          open immutable SEC EDGAR financial snapshots, inspect the exact filing accession behind every
          table cell, run deterministic calculations locally, and optionally connect your own AI provider
          key (stored encrypted at rest with explicit per-question consent).
        </p>
      </Card>

      <Card className="space-y-3 p-6">
        <h2 className="font-serif text-lg font-semibold">3. Scope &amp; data boundaries</h2>
        <p className="text-sm leading-relaxed text-[var(--bw-ink-muted)]">
          BenchmarkWatcher provides historical, backward-looking reference observations only. Missing
          publication dates stay visible as gaps, revisions are tracked, and exact backend values drive
          all arithmetic and CSV exports.
        </p>
      </Card>
    </div>
  );
}
