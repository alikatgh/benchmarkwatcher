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
  RotateCcw,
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
  SegmentedControl,
  cn,
  formatCompactNumber,
  formatPrice,
} from "@benchmarkwatcher/ui";
import { PriceChart } from "@/components/charts/price-chart";

function formatMetricValue(value: number, unit: string): string {
  if (unit.includes("/shares")) return formatPrice(value, 2);
  if (unit === "%" || unit.toLowerCase().includes("ratio")) return `${value.toFixed(2)}%`;
  return formatCompactNumber(value);
}

type StatementSection = "all" | "income" | "balance" | "cashflow";

function classifyMetricSection(category?: string, label?: string): StatementSection {
  const hay = `${category || ""} ${label || ""}`.toLowerCase();
  if (hay.includes("cash") || hay.includes("capex") || hay.includes("free_cash") || hay.includes("operating cash")) {
    return "cashflow";
  }
  if (hay.includes("balance") || hay.includes("asset") || hay.includes("liabil") || hay.includes("debt") || hay.includes("equity")) {
    return "balance";
  }
  return "income";
}

export default function CompanyReportPage() {
  const params = useParams<{ reportId: string }>();
  const router = useRouter();
  const reportId = params.reportId;

  const [payload, setPayload] = React.useState<CompanyReportPayload | null>(null);
  const [frequency, setFrequency] = React.useState<"annual" | "quarterly" | "ttm">("annual");
  const [section, setSection] = React.useState<StatementSection>("all");
  const [chartedMetricId, setChartedMetricId] = React.useState<string>("");
  const [inspectedCell, setInspectedCell] = React.useState<{
    metricLabel: string;
    periodLabel: string;
    unit: string;
    cell: CompanyMetricCell;
  } | null>(null);

  const [question, setQuestion] = React.useState("");
  const [selectedProvider, setSelectedProvider] = React.useState("local");
  const [consent, setConsent] = React.useState(false);
  const [resetContext, setResetContext] = React.useState(false);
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
          setChartedMetricId(data.report.metrics[0].id);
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
      const lastMsg = resetContext ? undefined : payload.messages[payload.messages.length - 1];
      const msg = await api.workspace.askReport(reportId, {
        question: question.trim(),
        provider: selectedProvider,
        previous_message_id: lastMsg?.id ?? null,
        consent: selectedProvider === "local" ? true : consent,
      });
      setPayload((prev) => (prev ? { ...prev, messages: [...prev.messages, msg] } : prev));
      setQuestion("");
      setResetContext(false);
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
  const hasTtm = report.periods.some((p) => p.frequency === "ttm");
  const activeFreq = frequency === "ttm" && !hasTtm ? "annual" : frequency;

  const visiblePeriods = report.periods
    .filter((p) => p.frequency === activeFreq)
    .sort((a, b) => (a.end < b.end ? 1 : -1))
    .slice(0, 8);

  const visibleMetrics =
    section === "all"
      ? report.metrics
      : report.metrics.filter((m) => classifyMetricSection(m.category, m.label) === section);

  const activeMetric =
    report.metrics.find((m) => m.id === chartedMetricId) || report.metrics[0] || null;

  const chartHistory = activeMetric
    ? report.periods
        .filter((p) => p.frequency === activeFreq && activeMetric.values[p.id])
        .sort((a, b) => (a.end < b.end ? -1 : 1))
        .map((p) => ({
          date: p.end,
          price: activeMetric.values[p.id].value,
          period: p.label,
        }))
    : [];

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

      {/* Clickable KPI highlight cards switching the financial history chart */}
      {highlights.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map((h) => {
            const active = activeMetric?.id === h.id;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => setChartedMetricId(h.id)}
                className="text-left cursor-pointer"
              >
                <Card
                  className={cn(
                    "bw-pressable p-4 transition-colors",
                    active ? "border-[var(--bw-accent)] ring-1 ring-[var(--bw-accent)]" : "hover:border-[var(--bw-border-strong)]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--bw-ink-muted)]">
                    <span>{h.label}</span>
                    {active && <span className="font-mono text-[10px] text-[var(--bw-accent)]">Charted</span>}
                  </div>
                  <div className="bw-num mt-1 text-2xl font-semibold text-[var(--bw-ink)]">
                    {h.formatted}
                  </div>
                  <div className="bw-date mt-0.5 text-[11px] text-[var(--bw-ink-subtle)]">
                    {h.period} · {h.unit}
                  </div>
                </Card>
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive Financial History Chart */}
      {activeMetric && chartHistory.length > 1 && (
        <Card className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="bw-section-hd">Financial history</span>
              <h2 className="font-serif text-lg font-semibold text-[var(--bw-ink)]">
                {activeMetric.label} ({activeFreq.toUpperCase()})
              </h2>
            </div>
            <select
              aria-label="Choose charted financial metric"
              value={activeMetric.id}
              onChange={(e) => setChartedMetricId(e.target.value)}
              className="h-8 rounded-md border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] px-2.5 text-xs text-[var(--bw-ink)]"
            >
              {report.metrics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.unit})
                </option>
              ))}
            </select>
          </div>
          <PriceChart
            title={`${report.company} · ${activeMetric.label}`}
            unit={activeMetric.unit}
            currency={activeMetric.unit || "USD"}
            history={chartHistory}
            height={280}
          />
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Financial statements table with section tabs, TTM, and clickable filing citations */}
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
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedControl
                  ariaLabel="Statement section"
                  value={section}
                  onChange={setSection}
                  options={[
                    { value: "all", label: "All" },
                    { value: "income", label: "Income" },
                    { value: "balance", label: "Balance" },
                    { value: "cashflow", label: "Cash flow" },
                  ]}
                />
                <SegmentedControl
                  ariaLabel="Reporting frequency"
                  value={activeFreq}
                  onChange={setFrequency}
                  options={[
                    { value: "annual", label: "Annual" },
                    { value: "quarterly", label: "Quarterly" },
                    ...(hasTtm ? [{ value: "ttm" as const, label: "TTM" }] : []),
                  ]}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--bw-border)] bg-[var(--bw-surface-muted)]/60 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--bw-ink-muted)]">
                    <th className="px-4 py-2.5">Metric</th>
                    {visiblePeriods.map((p) => (
                      <th key={p.id} className="bw-date px-3 py-2.5 text-right">
                        {p.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--bw-border)]">
                  {visibleMetrics.map((metric) => (
                    <tr key={metric.id} className="hover:bg-[var(--bw-surface-muted)]/40">
                      <td className="px-4 py-2.5 font-medium text-[var(--bw-ink)]">
                        <button
                          type="button"
                          onClick={() => setChartedMetricId(metric.id)}
                          className="text-left hover:text-[var(--bw-accent)] hover:underline cursor-pointer"
                        >
                          {metric.label}
                        </button>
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
              <div className="flex items-center gap-2 bw-section-hd">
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
              <div className="flex items-center justify-between gap-2 border-b border-[var(--bw-border)] pb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[var(--bw-accent)]" />
                  <div>
                    <h2 className="font-serif text-base font-semibold text-[var(--bw-ink)]">
                      Ask beside your report
                    </h2>
                    <p className="text-[11px] text-[var(--bw-ink-muted)]">
                      Exact backend arithmetic + optional BYOK evidence commentary.
                    </p>
                  </div>
                </div>
                {messages.length > 0 && (
                  <Button
                    variant={resetContext ? "primary" : "ghost"}
                    size="xs"
                    title="Start next question as a fresh topic"
                    onClick={() => setResetContext((v) => !v)}
                  >
                    <RotateCcw className="h-3 w-3" />
                    New topic
                  </Button>
                )}
              </div>

              <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--bw-ink-muted)]">
                    Ask a question such as &ldquo;Show revenue across available annual periods.&rdquo;
                  </p>
                ) : (
                  messages.map((m) => {
                    const rows = Array.isArray(m.result.rows)
                      ? (m.result.rows as Array<Record<string, unknown>>)
                      : [];
                    return (
                      <div
                        key={m.id}
                        className="space-y-2 rounded-lg border border-[var(--bw-border)] bg-[var(--bw-surface-elevated)] p-3 text-xs"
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
                        {rows.length > 0 && (
                          <div className="overflow-x-auto rounded border border-[var(--bw-border)] bg-[var(--bw-surface)] p-2">
                            <table className="w-full text-[11px]">
                              <tbody>
                                {rows.slice(0, 6).map((r, i) => (
                                  <tr key={i} className="border-b border-[var(--bw-border)] last:border-0">
                                    <td className="bw-date py-1 pr-2 text-[var(--bw-ink-muted)]">
                                      {String(r.period || r.label || i + 1)}
                                    </td>
                                    <td className="bw-num py-1 text-right font-medium text-[var(--bw-ink)]">
                                      {String(r.formatted || r.value || "—")}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })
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
                <div className="bw-date mt-1 text-[11px] text-[var(--bw-ink-muted)]">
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
