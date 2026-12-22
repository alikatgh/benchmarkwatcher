import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { api, ApiError } from "@benchmarkwatcher/api-client";
import { Badge, Card } from "@benchmarkwatcher/ui";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const article = await api.blogDetail(slug);
    return { title: article.title, description: article.summary };
  } catch {
    return { title: "Guide not found" };
  }
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let article;
  try {
    article = await api.blogDetail(slug);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <div className="text-xs text-[var(--bw-ink-muted)]">
        <Link href="/blog" className="hover:text-[var(--bw-accent)] hover:underline">
          ← All guides
        </Link>
      </div>

      <header className="space-y-3 border-b border-[var(--bw-border)] pb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--bw-ink-muted)]">
          <time dateTime={article.date} className="bw-date font-mono">
            {article.date}
          </time>
          <span>·</span>
          <Badge>{article.category}</Badge>
          <span>·</span>
          <span className="bw-num">{article.reading_minutes} min read</span>
        </div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)] sm:text-4xl">
          {article.title}
        </h1>
        <p className="text-base leading-relaxed text-[var(--bw-ink-muted)]">{article.summary}</p>
      </header>

      <div className="space-y-6">
        {article.sections.map((section, idx) => (
          <Card key={idx} className="space-y-3 p-6">
            <h2 className="font-serif text-xl font-semibold text-[var(--bw-ink)]">
              {section.heading}
            </h2>
            {section.paragraphs.map((p, pIdx) => (
              <p key={pIdx} className="text-sm leading-7 text-[var(--bw-ink)]">
                {p}
              </p>
            ))}
          </Card>
        ))}
      </div>
    </article>
  );
}
