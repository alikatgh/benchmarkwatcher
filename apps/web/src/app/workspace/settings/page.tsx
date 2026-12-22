"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import {
  api,
  ApiError,
  type WorkspaceConnection,
  type WorkspaceProviderInfo,
} from "@benchmarkwatcher/api-client";
import { Badge, Button, Card, Input } from "@benchmarkwatcher/ui";

export default function WorkspaceSettingsPage() {
  const router = useRouter();
  const [providers, setProviders] = React.useState<WorkspaceProviderInfo[]>([]);
  const [connections, setConnections] = React.useState<WorkspaceConnection[]>([]);
  const [defaultProvider, setDefaultProvider] = React.useState("");
  const [selected, setSelected] = React.useState("deepseek");
  const [apiKey, setApiKey] = React.useState("");
  const [consent, setConsent] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await api.workspace.providers();
        setProviders(res.providers);
        setConnections(res.connections);
        setDefaultProvider(res.default_provider);
        if (res.providers[0]) setSelected(res.providers[0].id);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/workspace/login");
        } else {
          setError(err instanceof ApiError ? err.detail : "Unable to load AI settings.");
        }
      }
    })();
  }, [router]);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const res = await api.workspace.connectProvider(selected, apiKey, consent);
      setConnections(res.connections);
      setApiKey("");
      setConsent(false);
      setMessage("Connection verified. Your key is stored encrypted at rest.");
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Could not connect provider.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(provider: string) {
    setError(null);
    try {
      const res = await api.workspace.removeProvider(provider);
      setConnections(res.connections);
      setMessage(`Removed saved ${provider} key.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Could not remove key.");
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
          <ShieldCheck className="h-3 w-3" /> Encrypted BYOK keys
        </Badge>
        <h1 className="font-serif text-3xl font-semibold text-[var(--bw-ink)]">
          AI provider connections
        </h1>
        <p className="text-sm text-[var(--bw-ink-muted)]">
          Connect your own provider API key for optional commentary alongside SEC filing reports. Keys are Fernet-encrypted at rest.
        </p>
      </header>

      {message && (
        <div className="rounded-lg border border-[var(--bw-delta-up)]/30 bg-[var(--bw-delta-up-bg)] px-4 py-2.5 text-xs text-[var(--bw-ink)]">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-[#990f3d]/30 bg-[#990f3d]/10 px-4 py-2.5 text-xs text-[#990f3d] dark:text-[#fb7185]">
          {error}
        </div>
      )}

      <Card className="space-y-4 p-5">
        <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">Connect a provider</h2>
        <form onSubmit={handleConnect} className="space-y-3">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            aria-label="Select AI provider"
            className="h-9 w-full rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-3 text-sm text-[var(--bw-ink)]"
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} — {p.description}
              </option>
            ))}
          </select>

          <Input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Paste your provider API key"
            required
          />

          <label className="flex items-start gap-2 text-xs text-[var(--bw-ink-muted)]">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5"
            />
            <span>Confirm running a connection check with this provider before saving the encrypted key.</span>
          </label>

          <Button type="submit" variant="primary" size="md" disabled={busy || !apiKey.trim()}>
            <KeyRound className="h-3.5 w-3.5" />
            {busy ? "Verifying…" : "Test & save key"}
          </Button>
        </form>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">Connected keys</h2>
        {connections.length === 0 ? (
          <p className="text-xs text-[var(--bw-ink-muted)]">
            No external provider keys connected. Local deterministic answers remain available without any key.
          </p>
        ) : (
          <div className="divide-y divide-[var(--bw-border)]">
            {connections.map((conn) => (
              <div key={conn.provider} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <div className="flex items-center gap-2 font-semibold text-[var(--bw-ink)]">
                    <span>{conn.provider}</span>
                    {defaultProvider === conn.provider && <Badge>Default</Badge>}
                  </div>
                  <div className="text-[11px] text-[var(--bw-ink-muted)]">
                    Models: {conn.models.join(", ") || "Verified"}
                  </div>
                </div>
                <Button variant="ghost" size="xs" onClick={() => handleRemove(conn.provider)}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
