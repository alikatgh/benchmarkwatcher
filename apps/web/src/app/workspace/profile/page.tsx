"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { api, ApiError } from "@benchmarkwatcher/api-client";
import { Badge, Button, Card, Input } from "@benchmarkwatcher/ui";

export default function WorkspaceProfilePage() {
  const router = useRouter();
  const [dailyLimit, setDailyLimit] = React.useState(20);
  const [maxLimit, setMaxLimit] = React.useState(30);
  const [paused, setPaused] = React.useState(false);
  const [usage, setUsage] = React.useState<Record<string, unknown> | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await api.workspace.profile("month");
        setUsage(res.usage);
        const limits = res.limits as { daily_limit?: number; maximum?: number; paused?: boolean };
        if (typeof limits.daily_limit === "number") setDailyLimit(limits.daily_limit);
        if (typeof limits.maximum === "number") setMaxLimit(limits.maximum);
        setPaused(Boolean(limits.paused));
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/workspace/login");
        } else {
          setError(err instanceof ApiError ? err.detail : "Could not load API controls.");
        }
      }
    })();
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const res = await api.workspace.updateProfile(dailyLimit, paused);
      setUsage(res.usage);
      setMessage("API controls saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Could not update controls.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="text-xs text-[var(--bw-ink-muted)]">
        <Link href="/workspace" className="hover:text-[var(--bw-accent)] hover:underline">
          ← Back to workspace
        </Link>
      </div>

      <header className="space-y-1.5 border-b border-[var(--bw-border)] pb-5">
        <Badge>
          <SlidersHorizontal className="h-3 w-3" /> Request guardrails
        </Badge>
        <h1 className="font-serif text-3xl font-semibold text-[var(--bw-ink)]">
          API usage &amp; daily limits
        </h1>
        <p className="text-sm text-[var(--bw-ink-muted)]">
          Control how many external BYOK provider calls your workspace may issue per day.
        </p>
      </header>

      {message && (
        <div className="rounded-lg border border-[var(--bw-delta-up)]/30 bg-[var(--bw-delta-up-bg)] px-4 py-2.5 text-xs">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-[#990f3d]/30 bg-[#990f3d]/10 px-4 py-2.5 text-xs text-[#990f3d] dark:text-[#fb7185]">
          {error}
        </div>
      )}

      <Card className="space-y-4 p-5">
        <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">Daily limit</h2>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="daily-limit" className="text-xs font-medium text-[var(--bw-ink)]">
              Maximum provider calls per 24 hours (1–{maxLimit})
            </label>
            <Input
              id="daily-limit"
              type="number"
              min={1}
              max={maxLimit}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(Number(e.target.value) || 1)}
              className="max-w-[160px]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--bw-ink)]">
            <input
              type="checkbox"
              checked={paused}
              onChange={(e) => setPaused(e.target.checked)}
            />
            <span>Pause external AI provider calls (local arithmetic still works)</span>
          </label>

          <Button type="submit" variant="primary" size="md" disabled={saving}>
            {saving ? "Saving…" : "Save controls"}
          </Button>
        </form>
      </Card>

      {usage && (
        <Card className="space-y-2 p-5">
          <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">Recent usage</h2>
          <pre className="overflow-auto rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3 font-mono text-[11px] text-[var(--bw-ink)]">
            {JSON.stringify(usage, null, 2)}
          </pre>
        </Card>
      )}
    </div>
  );
}
