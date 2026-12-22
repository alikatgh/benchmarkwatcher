import type { Metadata } from "next";
import { Badge, Card } from "@benchmarkwatcher/ui";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "How BenchmarkWatcher handles browser preferences, workspace accounts, encrypted provider keys, and public data browsing.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2 border-b border-[var(--bw-border)] pb-6">
        <Badge>Privacy</Badge>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)]">
          Privacy &amp; data handling
        </h1>
        <p className="text-sm text-[var(--bw-ink-muted)]">
          Clear boundaries between browser-local preferences, account records, and optional BYOK requests.
        </p>
      </header>

      <Card className="space-y-3 p-6 text-sm leading-relaxed text-[var(--bw-ink-muted)]">
        <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">Public browsing</h2>
        <p>
          Appearance themes, change-color palettes, watchlists, and local research notes are stored solely
          in your browser’s local storage. Public pages do not require cookies or third-party tracking scripts.
        </p>
      </Card>

      <Card className="space-y-3 p-6 text-sm leading-relaxed text-[var(--bw-ink-muted)]">
        <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">Workspace accounts &amp; BYOK keys</h2>
        <p>
          Authenticated workspace sessions use HttpOnly, SameSite=Lax cookies paired with CSRF verification
          and no-store caching headers. Optional user-supplied AI provider keys are encrypted at rest with
          Fernet symmetric encryption and are only sent to the selected provider after explicit per-request
          consent. You may remove saved keys at any time in Workspace settings.
        </p>
      </Card>
    </div>
  );
}
