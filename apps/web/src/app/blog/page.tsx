import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@benchmarkwatcher/api-client";
import { Badge, Card } from "@benchmarkwatcher/ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog & Guides",
  description:
    "Practical guides to commodity benchmarks, World Bank and FAOSTAT data, SEC filings, and interactive visualizations.",
};

export default async function BlogIndexPage() {
  const articles = await api.blogList();
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-2 border-b border-[var(--bw-border)] pb-6">
        <Badge>Editorial guides</Badge>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-4xl">
          The BenchmarkWatcher blog
        </h1>
        <p className="text-sm text-[var(--bw-ink-muted)]">
          Product updates and practical guides for working with historical public reference data.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4">
        {articles.map((article) => (
          <Card key={article.slug} className="p-6 transition-colors hover:border-[var(--bw-border-strong)]">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--bw-ink-muted)]">
              <time dateTime={article.date} className="bw-date font-mono">
                {article.date}
              </time>
              <span>·</span>
              <Badge>{article.category}</Badge>
              <span>·</span>
              <span className="bw-num">{article.reading_minutes} min read</span>
            </div>
            <h2 className="mt-2 font-serif text-xl font-semibold text-[var(--bw-ink)]">
              <Link href={`/blog/${article.slug}`} className="hover:text-[var(--bw-accent)] hover:underline">
                {article.title}
              </Link>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--bw-ink-muted)]">
              {article.summary}
            </p>
            <div className="mt-3">
              <Link
                href={`/blog/${article.slug}`}
                className="text-xs font-medium text-[var(--bw-accent)] hover:underline"
              >
                Read guide →
              </Link>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
