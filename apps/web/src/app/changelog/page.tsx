import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@benchmarkwatcher/api-client";
import { Badge, Card } from "@benchmarkwatcher/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Changelog",
  description:
    "Release notes and milestones for BenchmarkWatcher, including the unified React 19 workspace, FastAPI v2, SEC company research, and public data library.",
};

export default async function ChangelogPage() {
  const entries = await api.changelog();
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-2 border-b border-[var(--bw-border)] pb-6">
        <Badge>Release history</Badge>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-4xl">
          Changelog
        </h1>
        <p className="text-sm text-[var(--bw-ink-muted)]">
          Platform updates, design system milestones, and changes to the public data catalog.
        </p>
      </header>

      <div className="space-y-5">
        {entries.map((entry) => (
          <Card key={entry.id} id={entry.id} className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <time dateTime={entry.date} className="bw-date font-mono text-xs text-[var(--bw-ink-muted)]">
                {entry.date}
              </time>
              <Badge>{entry.tag}</Badge>
            </div>
            <h2 className="mt-2 font-serif text-xl font-semibold text-[var(--bw-ink)]">
              {entry.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--bw-ink-muted)]">
              {entry.summary}
            </p>
            <ul className="mt-4 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--bw-ink)]">
              {entry.highlights.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
            {entry.article_slug && (
              <div className="mt-4 border-t border-[var(--bw-border)] pt-3">
                <Link
                  href={`/blog/${entry.article_slug}`}
                  className="text-xs font-medium text-[var(--bw-accent)] hover:underline"
                >
                  Read the related guide →
                </Link>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
