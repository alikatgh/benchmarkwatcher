import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card } from "@benchmarkwatcher/ui";

export const metadata: Metadata = {
  title: "Support",
  description: "Contact, issue reporting, and troubleshooting for BenchmarkWatcher data and accounts.",
};

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2 border-b border-[var(--bw-border)] pb-6">
        <Badge>Support</Badge>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)]">
          Support &amp; troubleshooting
        </h1>
        <p className="text-sm text-[var(--bw-ink-muted)]">
          Help with public data attribution, refresh dates, and workspace account recovery.
        </p>
      </header>

      <Card className="space-y-3 p-6 text-sm leading-relaxed text-[var(--bw-ink-muted)]">
        <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">Data questions &amp; corrections</h2>
        <p>
          Every benchmark and dataset lists its originating publisher and last refresh date in the{" "}
          <Link href="/sources" className="text-[var(--bw-accent)] hover:underline">Source catalog</Link>.
          Monthly and annual series update on their publisher’s schedule; delayed or revised figures are expected.
        </p>
        <p>
          Report code issues or source attribution discrepancies on{" "}
          <a
            href="https://github.com/alikatgh/benchmarkwatcher/issues"
            target="_blank"
            rel="noreferrer"
            className="text-[var(--bw-accent)] hover:underline"
          >
            GitHub Issues
          </a>
          .
        </p>
      </Card>

      <Card className="space-y-3 p-6 text-sm leading-relaxed text-[var(--bw-ink-muted)]">
        <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">Account recovery</h2>
        <p>
          Workspace accounts use a one-time recovery code generated at registration rather than email
          resets. Visit{" "}
          <Link href="/workspace/recover" className="text-[var(--bw-accent)] hover:underline">
            Account recovery
          </Link>{" "}
          to rotate your password and issue a fresh recovery code.
        </p>
      </Card>
    </div>
  );
}
