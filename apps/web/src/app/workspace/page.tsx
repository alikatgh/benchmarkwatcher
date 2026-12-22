"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  FileText,
  KeyRound,
  LogOut,
  Search,
  SlidersHorizontal,
  UserCheck,
} from "lucide-react";
import {
  api,
  ApiError,
  type CompanyReportSummary,
  type CompanySearchMatch,
  type WorkspaceSessionResponse,
} from "@benchmarkwatcher/api-client";
import { Badge, Button, Card, Input } from "@benchmarkwatcher/ui";

export default function WorkspaceHomePage() {
  const router = useRouter();
  const [session, setSession] = React.useState<WorkspaceSessionResponse | null>(null);
  const [reports, setReports] = React.useState<CompanyReportSummary[]>([]);
  const [query, setQuery] = React.useState("");
  const [matches, setMatches] = React.useState<CompanySearchMatch[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [openingCik, setOpeningCik] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        const sess = await api.workspace.session();
        if (!active) return;
        setSession(sess);
        if (!sess.enabled) {
          setLoading(false);
          return;
        }
        if (!sess.authenticated) {
          router.replace("/workspace/login");
          return;
        }
        const saved = await api.workspace.listReports();
        if (active) setReports(saved);
      } catch (err) {
        if (active) setError(err instanceof ApiError ? err.detail : "Unable to load workspace.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setError(null);
    setSearching(true);
    try {
      const res = await api.workspace.searchCompanies(query.trim());
      setMatches(res.companies);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Company search failed.");
    } finally {
      setSearching(false);
    }
  }

  async function handleOpenReport(cik: string) {
    setError(null);
    setOpeningCik(cik);
    try {
      const rec = await api.workspace.openReport(cik, session?.csrf_token);
      router.push(`/workspace/reports/${rec.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Could not build SEC company report.");
    } finally {
      setOpeningCik(null);
    }
  }

  async function handleLogout() {
    try {
      await api.workspace.logout(session?.csrf_token);
    } finally {
      router.replace("/workspace/login");
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-[var(--bw-ink-muted)]">Loading workspace…</div>;
  }

  if (session && !session.enabled) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Card className="space-y-3 p-6">
          <Badge>Workspace disabled</Badge>
          <h1 className="font-serif text-2xl font-semibold text-[var(--bw-ink)]">
            Company Research Workspace is currently offline
          </h1>
          <p className="text-sm text-[var(--bw-ink-muted)]">
            Enable <code className="font-mono">WORKSPACE_ENABLED=1</code> with persistent session and
            Fernet encryption keys on the API server to activate private accounts.
          </p>
          <Link href="/companies">
            <Button variant="primary">Browse public SEC disclosures</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--bw-border)] pb-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Badge>
              <UserCheck className="h-3 w-3" /> Signed in as {session?.username}
            </Badge>
          </div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)]">
            Company research workspace
          </h1>
          <p className="text-sm text-[var(--bw-ink-muted)]">
            Search US reporting issuers, open immutable SEC EDGAR financial snapshots, and verify every figure to its filing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/workspace/settings">
            <Button variant="outline" size="sm">
              <KeyRound className="h-3.5 w-3.5" />
              AI providers
            </Button>
          </Link>
          <Link href="/workspace/profile">
            <Button variant="outline" size="sm">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              API usage
            </Button>
          </Link>
          <Button variant="ghost" size="sm" onClick={handleLogout}>
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </Button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-[#990f3d]/30 bg-[#990f3d]/10 px-4 py-2.5 text-xs text-[#990f3d] dark:text-[#fb7185]"
        >
          {error}
        </div>
      )}

      {/* SEC Company Search */}
      <Card className="space-y-4 p-5">
        <div className="space-y-1">
          <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">
            Open an SEC company snapshot
          </h2>
          <p className="text-xs text-[var(--bw-ink-muted)]">
            Search by ticker symbol, company name, or CIK. Snapshots freeze annual, quarterly, and trailing-year filings together.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--bw-ink-subtle)]" />
            <Input
              id="workspace-company-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter ticker or company name (e.g. AAPL, JPM)…"
              aria-label="Search SEC companies"
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="primary" size="md" disabled={searching}>
            {searching ? "Searching…" : "Search SEC"}
          </Button>
        </form>

        {matches.length > 0 && (
          <div className="divide-y divide-[var(--bw-border)] rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)]">
            {matches.map((m) => (
              <div
                key={m.cik}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--bw-ink)]">{m.name}</span>
                    {m.ticker && <Badge className="font-mono">{m.ticker}</Badge>}
                    {m.exchange && <span className="text-[var(--bw-ink-muted)]">{m.exchange}</span>}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--bw-ink-subtle)]">CIK {m.cik}</div>
                </div>
                <Button
                  variant="primary"
                  size="xs"
                  disabled={openingCik === m.cik}
                  onClick={() => handleOpenReport(m.cik)}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  {openingCik === m.cik ? "Building snapshot…" : "Open report"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Saved Reports */}
      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-[var(--bw-ink)]">
          Saved company snapshots
        </h2>
        {reports.length === 0 ? (
          <Card className="p-8 text-center text-xs text-[var(--bw-ink-muted)]">
            No saved reports yet. Search for a company above to create your first immutable SEC snapshot.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {reports.map((rep) => (
              <Link key={rep.id} href={`/workspace/reports/${rep.id}`} className="group block">
                <Card className="flex items-center justify-between gap-3 p-4 transition-colors group-hover:border-[var(--bw-border-strong)]">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-[var(--bw-accent)]" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--bw-ink)] group-hover:text-[var(--bw-accent)]">
                        {rep.title}
                      </div>
                      <div className="font-mono text-[11px] text-[var(--bw-ink-muted)]">
                        CIK {rep.cik}
                      </div>
                    </div>
                  </div>
                  <span className="bw-date font-mono text-[11px] text-[var(--bw-ink-muted)]">
                    {new Date(rep.created_at * 1000).toISOString().slice(0, 10)}
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
