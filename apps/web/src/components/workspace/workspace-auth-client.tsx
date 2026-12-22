"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@benchmarkwatcher/api-client";
import { Badge, Button, Card, Input } from "@benchmarkwatcher/ui";

export function WorkspaceAuthClient({
  mode,
}: {
  mode: "login" | "register" | "recover";
}) {
  const router = useRouter();
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [recoveryCode, setRecoveryCode] = React.useState("");
  const [issuedRecovery, setIssuedRecovery] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await api.workspace.login(username, password);
        router.push("/workspace");
        router.refresh();
      } else if (mode === "register") {
        const res = await api.workspace.register(username, password);
        setIssuedRecovery(res.recovery_code);
      } else {
        const res = await api.workspace.recover(username, recoveryCode, password);
        setIssuedRecovery(res.recovery_code);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copyRecovery() {
    if (!issuedRecovery) return;
    try {
      await navigator.clipboard.writeText(issuedRecovery);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  if (issuedRecovery) {
    return (
      <div className="mx-auto max-w-md py-8">
        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--bw-accent)]">
            <ShieldCheck className="h-4 w-4" />
            <span>Save your one-time recovery code</span>
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[var(--bw-ink)]">
            Account ready
          </h1>
          <p className="text-xs leading-relaxed text-[var(--bw-ink-muted)]">
            Store this code in a password manager. BenchmarkWatcher does not send email resets—this
            code is the only way to recover access if you lose your password.
          </p>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--bw-border-strong)] bg-[var(--bw-surface-elevated)] px-3 py-2.5 font-mono text-xs text-[var(--bw-ink)]">
            <span className="break-all select-all">{issuedRecovery}</span>
            <Button variant="ghost" size="icon" aria-label="Copy recovery code" onClick={copyRecovery}>
              {copied ? <Check className="h-4 w-4 text-[var(--bw-delta-up)]" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <Button
            variant="primary"
            size="md"
            className="w-full"
            onClick={() => {
              router.push("/workspace");
              router.refresh();
            }}
          >
            Continue to Company Research
          </Button>
        </Card>
      </div>
    );
  }

  const title =
    mode === "login"
      ? "Sign in to Company Research"
      : mode === "register"
      ? "Create a workspace account"
      : "Recover workspace account";

  return (
    <div className="mx-auto max-w-md py-8">
      <Card className="space-y-5 p-6">
        <div className="space-y-1.5">
          <Badge>
            <Lock className="h-3 w-3" /> Owner-scoped workspace
          </Badge>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-[var(--bw-ink)]">
            {title}
          </h1>
          <p className="text-xs leading-relaxed text-[var(--bw-ink-muted)]">
            Open immutable SEC EDGAR financial snapshots, verify filing accessions, and optionally
            connect your own encrypted AI provider keys.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#990f3d]/30 bg-[#990f3d]/10 px-3 py-2 text-xs text-[#990f3d] dark:text-[#fb7185]"
          >
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="ws-username" className="text-xs font-medium text-[var(--bw-ink)]">
              Username
            </label>
            <Input
              id="ws-username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              minLength={3}
              maxLength={40}
              placeholder="analyst_name"
            />
          </div>

          {mode === "recover" && (
            <div className="space-y-1">
              <label htmlFor="ws-recovery" className="text-xs font-medium text-[var(--bw-ink)]">
                Recovery code
              </label>
              <Input
                id="ws-recovery"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
                required
                placeholder="Paste your saved recovery code"
              />
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="ws-password" className="text-xs font-medium text-[var(--bw-ink)]">
              {mode === "recover" ? "New password (12+ characters)" : "Password"}
            </label>
            <Input
              id="ws-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={mode === "login" ? 1 : 12}
              maxLength={256}
              placeholder={mode === "login" ? "Enter your password" : "At least 12 characters"}
            />
          </div>

          <Button type="submit" variant="primary" size="md" className="w-full" disabled={busy}>
            <KeyRound className="h-3.5 w-3.5" />
            {busy
              ? "Working…"
              : mode === "login"
              ? "Sign in"
              : mode === "register"
              ? "Create account"
              : "Reset password"}
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--bw-border)] pt-3 text-xs text-[var(--bw-ink-muted)]">
          {mode !== "register" ? (
            <Link href="/workspace/register" className="text-[var(--bw-accent)] hover:underline">
              Create an account
            </Link>
          ) : (
            <Link href="/workspace/login" className="text-[var(--bw-accent)] hover:underline">
              Already have an account? Sign in
            </Link>
          )}
          {mode !== "recover" && (
            <Link href="/workspace/recover" className="hover:text-[var(--bw-ink)] hover:underline">
              Forgot password?
            </Link>
          )}
        </div>
      </Card>
    </div>
  );
}
