"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Calculator,
  Download,
  ExternalLink,
  FileSearch,
  MessageSquare,
  Send,
} from "lucide-react";
import {
  api,
  ApiError,
  type CompanyMetricCell,
  type CompanyReportPayload,
} from "@benchmarkwatcher/api-client";
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  Input,
  formatCompactNumber,
  formatPrice,
} from "@benchmarkwatcher/ui";

function formatMetricValue(value: number, unit: string): string {
  if (unit.includes("/shares")) return formatPrice(value, 2);
  if (unit === "%" || unit.toLowerCase().includes("ratio")) return `${value.toFixed(2)}%`;
  return formatCompactNumber(value);
}

export default function CompanyReportPage() {
  const params = useParams<{ reportId: string }>();
  const router = useRouter();
  const reportId = params.reportId;

  const [payload, setPayload] = React.useState<CompanyReportPayload | null>(null);
  const [frequency, setFrequency] = React.useState<"annual" | "quarterly">("annual");
  const [inspectedCell, setInspectedCell] = React.useState<{
    metricLabel: string;
    periodLabel: string;
    unit: string;
    cell: CompanyMetricCell;
  } | null>(null);

  const [question, setQuestion] = React.useState("");
  const [selectedProvider, setSelectedProvider] = React.useState("local");
  const [consent, setConsent] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const [calcMetric, setCalcMetric] = React.useState("");
  const [calcResult, setCalcResult] = React.useState<Record<string, unknown> | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api.workspace.getReport(reportId);
        if (!active) return;
        setPayload(data);
        if (data.report.metrics.length > 0) {
          setCalcMetric(data.report.metrics[0].id);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/workspace/login");
          return;
        }
        if (active) setError(err instanceof ApiError ? err.detail : "Unable to load company report.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reportId, router]);

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || !payload) return;
    setError(null);
    setAsking(true);
    try {
      const lastMsg = payload.messages[payload.messages.length - 1];
      const msg = await api.workspace.askReport(reportId, {
        question: question.trim(),
        provider: selectedProvider,
        previous_message_id: lastMsg?.id ?? null,
        consent: selectedProvider === "local" ? true : consent,
      });
      setPayload((prev) => (prev ? { ...prev, messages: [...prev.messages, msg] } : prev));
      setQuestion("");
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Question failed.");
    } finally {
      setAsking(false);
    }
  }

  async function handleCalculate() {
    if (!calcMetric) return;
    setError(null);
    try {
      const res = await api.workspace.calculateReport(reportId, {
        metric: calcMetric,
        operation: "series",
        frequency,
      });
      setCalcResult(res.result);
    } catch (err) {
      setError(err instanceof ApiError ? err.detail : "Calculation failed.");
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-[var(--bw-ink-muted)]">Loading SEC report…</div>;
  }

  if (!payload) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <p className="text-sm text-[var(--bw-ink-muted)]">{error || "Report not found."}</p>
        <Link href="/workspace" className="mt-3 inline-block text-xs font-medium text-[var(--bw-accent)] hover:underline">
          ← Back to workspace
        </Link>
      </div>
    );
  }

  const { report, highlights, messages, connections } = payload;
  const visiblePeriods = report.periods
    .filter((p) => p.frequency === frequency)
    .sort((a, b) => (a.end < b.end ? 1 : -1))
    .slice(0, 8);

  const providerOptions: Array<{ value: string; label: string }> = [
    { value: "local", label: "Local deterministic arithmetic (no external API)" },
  ];
  for (const conn of connections) {
    for (const model of conn.models) {
      providerOptions.push({
        value: `${conn.provider}:${model}`,
        label: `${conn.provider} · ${model} (BYOK)`,
      });
    }
  }

  return (
    <div className="mx-auto max-w-[1360px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--bw-ink-muted)]">
        <Link href="/workspace" className="hover:text-[var(--bw-accent)] hover:underline">
          ← Workspace reports
        </Link>
        <a href={`/api/v2/workspace/reports/${encodeURIComponent(reportId)}/export.csv`}>
          <Button variant="outline" size="xs">
            <Download className="h-3.5 w-3.5" />
            Export financials CSV
          </Button>
        </a>
      </div>

      <header className="space-y-2 border-b border-[var(--bw-border)] pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Immutable SEC snapshot</Badge>
          <Badge className="font-mono">CIK {report.cik}</Badge>
          {report.tickers?.map((t) => (
            <Badge key={t} className="font-mono">{t}</Badge>
          ))}
        </div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-[var(--bw-ink)]">
          {report.company}
        </h1>
        {report.sic_description && (
          <p className="text-xs text-[var(--bw-ink-muted)]">{report.sic_description}</p>
        )}
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-[#990f3d]/30 bg-[#990f3d]/10 px-4 py-2.5 text-xs text-[#990f3d] dark:text-[#fb7185]"
        >
          {error}
        </div>
      )}

      {/* Headline financial highlights */}
      {highlights.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((h) => (
            <Card key={h.id} className="p-4">
              <div className="text-xs text-[var(--bw-ink-muted)]">{h.label}</div>
              <div className="bw-num mt-1 text-2xl font-semibold text-[var(--bw-ink)]">
                {h.formatted}
              </div>
              <div className="bw-date mt-0.5 font-mono text-[11px] text-[var(--bw-ink-subtle)]">
                {h.period} · {h.unit}
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Financial statements table with clickable filing citations */}
        <div className="space-y-4 lg:col-span-8">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--bw-border)] px-4 py-3">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">
                  Source-linked financial statements
                </h2>
                <p className="text-[11px] text-[var(--bw-ink-muted)]">
                  Click any figure to inspect its SEC filing accession, form, period, and calculation method.
                </p>
              </div>
              <div className="flex items-center gap-0.5 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-0.5 text-xs">
                {(["annual", "quarterly"] as const).map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => setFrequency(freq)}
                    className={`rounded px-2.5 py-1 capitalize font-medium cursor-pointer ${
                      frequency === freq
                        ? "bg-[var(--bw-accent)] text-[var(--bw-accent-ink)]"
                        : "text-[var(--bw-ink-muted)] hover:text-[var(--bw-ink)]"
                    }`}
                  >
                    {freq}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 text-[11px] font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                    <th className="px-4 py-2.5">Metric</th>
                    {visiblePeriods.map((p) => (
                      <th key={p.id} className="bw-date px-3 py-2.5 text-right font-mono">
                        {p.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--bw-border)]">
                  {report.metrics.map((metric) => (
                    <tr key={metric.id} className="hover:bg-[var(--bw-surface-muted)]/40">
                      <td className="px-4 py-2.5 font-medium text-[var(--bw-ink)]">
                        <div>{metric.label}</div>
                        <div className="text-[10px] text-[var(--bw-ink-subtle)]">{metric.unit}</div>
                      </td>
                      {visiblePeriods.map((p) => {
                        const cell = metric.values[p.id];
                        if (!cell) {
                          return (
                            <td key={p.id} className="px-3 py-2.5 text-right text-[var(--bw-ink-subtle)]">
                              —
                            </td>
                          );
                        }
                        return (
                          <td key={p.id} className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setInspectedCell({
                                  metricLabel: metric.label,
                                  periodLabel: p.label,
                                  unit: metric.unit,
                                  cell,
                                })
                              }
                              className="bw-num rounded px-1.5 py-0.5 font-medium text-[var(--bw-ink)] underline-offset-2 hover:bg-[var(--bw-accent-soft)] hover:text-[var(--bw-accent)] hover:underline cursor-pointer"
                            >
                              {formatMetricValue(cell.value, metric.unit)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Deterministic Calculator */}
          <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--bw-ink-muted)]">
                <Calculator className="h-3.5 w-3.5 text-[var(--bw-accent)]" />
                <span>Exact backend series audit</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Choose metric to audit"
                  value={calcMetric}
                  onChange={(e) => setCalcMetric(e.target.value)}
                  className="h-8 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2 text-xs text-[var(--bw-ink)]"
                >
                  {report.metrics.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <Button variant="outline" size="xs" onClick={handleCalculate}>
                  Verify series
                </Button>
              </div>
            </div>
            {calcResult && (
              <pre className="max-h-48 overflow-auto rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3 font-mono text-[11px] text-[var(--bw-ink)]">
                {JSON.stringify(calcResult, null, 2)}
              </pre>
            )}
          </Card>
        </div>

        {/* Research Q&A panel */}
        <div className="lg:col-span-4">
          <Card className="flex h-full flex-col justify-between gap-4 p-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 border-b border-[var(--bw-border)] pb-3">
                <MessageSquare className="h-4 w-4 text-[var(--bw-accent)]" />
                <div>
                  <h2 className="font-serif text-base font-semibold text-[var(--bw-ink)]">
                    Ask beside your report
                  </h2>
                  <p className="text-[11px] text-[var(--bw-ink-muted)]">
                    Local arithmetic runs on exact backend values; optional BYOK commentary cites filing evidence.
                  </p>
                </div>
              </div>

              <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--bw-ink-muted)]">
                    Ask a question such as &ldquo;Show revenue across available annual periods.&rdquo;
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className="space-y-1.5 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--bw-ink)]">{m.question}</span>
                        <Badge>{m.provider}</Badge>
                      </div>
                      <p className="leading-relaxed text-[var(--bw-ink-muted)]">
                        {String(
                          m.result.summary ||
                            m.result.answer ||
                            m.result.explanation ||
                            "Computed exact series from retained SEC filings."
                        )}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <form onSubmit={handleAsk} className="space-y-2.5 border-t border-[var(--bw-border)] pt-3">
              <select
                aria-label="Answer engine"
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
                className="h-8 w-full rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2 text-xs text-[var(--bw-ink)]"
              >
                {providerOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {selectedProvider !== "local" && (
                <label className="flex items-start gap-2 text-[11px] text-[var(--bw-ink-muted)]">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>I confirm sending this question and bounded report evidence to my selected provider.</span>
                </label>
              )}

              <div className="flex gap-1.5">
                <Input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask about revenue, cash flow, or periods…"
                  aria-label="Report question"
                  className="h-9 text-xs"
                />
                <Button type="submit" variant="primary" size="icon" disabled={asking || !question.trim()} aria-label="Send question">
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </div>

      {/* Filing Source Inspector Dialog */}
      <Dialog open={!!inspectedCell} onOpenChange={(open) => !open && setInspectedCell(null)}>
        <DialogContent
          title={inspectedCell ? `${inspectedCell.metricLabel} (${inspectedCell.periodLabel})` : "Filing source"}
          description="Exact SEC EDGAR source metadata behind this table cell."
        >
          {inspectedCell && (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface)] p-3">
                <div className="text-[11px] text-[var(--bw-ink-muted)]">Exact reported value</div>
                <div className="bw-num mt-0.5 text-xl font-semibold text-[var(--bw-ink)]">
                  {inspectedCell.cell.value.toLocaleString("en-US")} {inspectedCell.unit}
                </div>
                <div className="bw-date mt-1 font-mono text-[11px] text-[var(--bw-ink-muted)]">
                  Period: {inspectedCell.cell.start ? `${inspectedCell.cell.start} → ` : ""}
                  {inspectedCell.cell.end} · Method: {inspectedCell.cell.method}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--bw-ink)]">
                  <FileSearch className="h-3.5 w-3.5 text-[var(--bw-accent)]" />
                  <span>SEC filing citations ({inspectedCell.cell.sources.length})</span>
                </div>
                {inspectedCell.cell.sources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface)] px-3 py-2 hover:border-[var(--bw-border-strong)]"
                  >
                    <span className="truncate font-mono text-[11px] text-[var(--bw-ink)]">
                      {src.form || "SEC Filing"} {src.filed ? `· ${src.filed}` : ""} {src.accn ? `· ${src.accn}` : ""}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--bw-accent)]" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
