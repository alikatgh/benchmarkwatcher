/**
 * Strictly typed BenchmarkWatcher API v2 client shared across web and tooling.
 * Mirrors apps/api/schemas.py (OpenAPI 3.1).
 */

export interface HistoryPoint {
  date: string;
  price: number;
  period?: string | null;
}

export interface DescriptiveStats {
  abs_change_1_obs?: number | null;
  pct_change_1_obs?: number | null;
  abs_change_30_obs?: number | null;
  pct_change_30_obs?: number | null;
  abs_change_1y_obs?: number | null;
  pct_change_1y_obs?: number | null;
  high?: number | null;
  low?: number | null;
  average?: number | null;
  observation_count?: number | null;
}

export interface CommoditySummary {
  id: string;
  name: string;
  category: string;
  price: number | null;
  date: string | null;
  prev_price: number | null;
  prev_date: string | null;
  change: number | null;
  change_percent: number | null;
  currency: string;
  unit: string;
  frequency: string;
  source_name: string;
  source_url: string;
  source_type: string;
  updated_at?: string | null;
  sparkline: HistoryPoint[];
  history?: HistoryPoint[] | null;
}

export interface DistributionBin {
  start: number;
  end: number;
  count: number;
}

export interface MonthlyAverage {
  year: number;
  month: number;
  average: number;
  count: number;
}

export interface SourceLineageStep {
  stage: string;
  label: string;
  detail: string;
}

export interface CommodityDetail extends CommoditySummary {
  history: HistoryPoint[];
  derived_stats: DescriptiveStats;
  distribution: DistributionBin[];
  monthly_summary: MonthlyAverage[];
  source_steps: SourceLineageStep[];
}

export interface MarketSummary {
  total: number;
  up: number;
  down: number;
  flat: number;
  unavailable: number;
  latest_date: string | null;
  top_risers: CommoditySummary[];
  top_fallers: CommoditySummary[];
}

export interface CommoditiesListResponse {
  data: CommoditySummary[];
  meta: {
    count: number;
    range: string;
    category: string | null;
    since: string | null;
    partial: boolean;
    include_history: boolean;
    categories: string[];
    summary: MarketSummary | null;
  };
}

export interface DatasetSummary {
  source: string;
  publisher: string;
  dataset: string;
  name: string;
  checked_at: string | null;
  series_count: number;
  entity_count: number;
  indicator_count: number;
  observation_count: number;
}

export interface OverviewResponse {
  coverage: {
    status: "available" | "empty" | "unavailable";
    dataset_count: number | null;
    observation_count: number | null;
    history_count: number | null;
    country_histories: number | null;
    company_histories: number | null;
    companies: number | null;
    country_dataset_count: number | null;
    commodity_count: number;
    datasets: DatasetSummary[];
  };
  featured: CommoditySummary[];
  market_summary: MarketSummary;
}

export interface PaginationMeta {
  page: number;
  pages: number;
  total: number;
  start: number;
  end: number;
  page_size: number;
}

export interface TaxonomyNotice {
  notice: string;
  url: string;
}

export interface LibrarySeriesRow {
  id?: string | null;
  source?: string | null;
  publisher?: string | null;
  dataset?: string | null;
  dataset_name?: string | null;
  entity_type?: string | null;
  entity_id: string;
  entity_name: string;
  indicator_id?: string | null;
  indicator_name?: string | null;
  unit?: string | null;
  last_period?: string | null;
  last_value?: number | null;
  last_display_value?: string | number | null;
  last_status?: string | null;
  last_note?: string | null;
  observation_count: number;
  series_count?: number | null;
  checked_at?: string | null;
  source_url?: string | null;
  attribution?: string | null;
  license?: string | null;
}

export interface LibrarySeriesListResponse {
  records: LibrarySeriesRow[];
  datasets: DatasetSummary[];
  pagination: PaginationMeta;
  company: boolean;
  grouped: boolean;
  entity_id?: string | null;
  entity_name?: string | null;
  taxonomy_notices: TaxonomyNotice[];
}

export interface LibraryObservation {
  period: string;
  date: string;
  value: number;
  display_value: string | number;
  source_url?: string | null;
  status: string;
  footnote: string;
  metadata: Record<string, unknown>;
}

export interface LibrarySeriesDetail {
  id: string;
  source: string;
  publisher: string;
  dataset: string;
  dataset_name: string;
  entity_type: string;
  entity_id: string;
  entity_name: string;
  indicator_id: string;
  indicator_name: string;
  unit: string;
  observation_count: number;
  revision_count: number;
  checked_at: string | null;
  source_url: string | null;
  attribution: string | null;
  license: string | null;
  metadata: Record<string, unknown>;
  taxonomy_notices: TaxonomyNotice[];
  history: LibraryObservation[];
}

export interface SourceCatalogEntry {
  id: string;
  name: string;
  country_or_region: string;
  category: string;
  readiness: string;
  readiness_label: string;
  access: string;
  access_label: string;
  url: string;
  notes: string;
  series_count: number;
}

export interface SourcesCatalogResponse {
  publishers: SourceCatalogEntry[];
  saved_datasets: DatasetSummary[];
  readiness_counts: Record<string, number>;
  access_counts: Record<string, number>;
  total_publishers: number;
}

export interface GlobalReferenceRow {
  id: string;
  name: string;
  country: string;
  country_code: string;
  reference_type: string;
  reference_type_label: string;
  source_id: string;
  source_name: string;
  unit: string;
  frequency: string;
  latest_date: string | null;
  latest_period: string | null;
  latest_value: number | null;
  observation_count: number;
  checked_on: string | null;
}

export interface GlobalReferenceListResponse {
  records: GlobalReferenceRow[];
  pagination: PaginationMeta;
  types: Record<string, string>;
  available: number;
  country_count: number;
}

export interface GlobalReferenceDetail extends GlobalReferenceRow {
  source_url: string;
  license: string;
  attribution: string;
  notes: string;
  history: HistoryPoint[];
}

export interface SearchResultItem {
  id: string;
  kind: "commodity" | "dataset" | "company" | "reference" | "page";
  title: string;
  subtitle: string;
  href: string;
  badge: string;
  meta: string;
}

export interface UnifiedSearchResponse {
  query: string;
  results: SearchResultItem[];
}

export interface ChangelogEntry {
  id: string;
  date: string;
  title: string;
  tag: string;
  summary: string;
  highlights: string[];
  article_slug?: string | null;
}

export interface BlogArticle {
  slug: string;
  date: string;
  title: string;
  summary: string;
  category: string;
  reading_minutes: number;
  sections: Array<{ heading: string; paragraphs: string[] }>;
}

export interface WorkspaceProviderInfo {
  id: string;
  label: string;
  description: string;
  models: string[];
}

export interface WorkspaceConnection {
  provider: string;
  models: string[];
  checked_at: number;
}

export interface WorkspaceSessionResponse {
  enabled: boolean;
  authenticated: boolean;
  username?: string | null;
  default_provider?: string | null;
  csrf_token: string;
  providers: WorkspaceProviderInfo[];
}

export interface CompanySearchMatch {
  cik: string;
  ticker: string;
  name: string;
  exchange: string;
}

export interface CompanyReportSummary {
  id: string;
  title: string;
  cik: string;
  created_at: number;
}

export interface FilingSourceRef {
  url: string;
  form?: string;
  filed?: string;
  accn?: string;
  label?: string;
}

export interface CompanyMetricCell {
  value: number;
  start?: string | null;
  end: string;
  method: string;
  sources: FilingSourceRef[];
}

export interface CompanyMetricRow {
  id: string;
  label: string;
  unit: string;
  category?: string;
  values: Record<string, CompanyMetricCell>;
}

export interface CompanyPeriod {
  id: string;
  label: string;
  frequency: string;
  start?: string | null;
  end: string;
}

export interface CompanyReportPayload {
  record: CompanyReportSummary;
  report: {
    company: string;
    cik: string;
    version: string;
    tickers?: string[];
    sic_description?: string;
    periods: CompanyPeriod[];
    metrics: CompanyMetricRow[];
  };
  latest_period: CompanyPeriod | null;
  highlights: Array<{
    id: string;
    label: string;
    unit: string;
    value: number;
    formatted: string;
    period: string;
  }>;
  messages: Array<{
    id: string;
    question: string;
    provider: string;
    result: Record<string, unknown>;
    created_at: number;
  }>;
  connections: WorkspaceConnection[];
}

export class ApiError extends Error {
  status: number;
  detail: string;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export function getApiBaseUrl(): string {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  if (typeof window === "undefined") {
    return env?.API_V2_INTERNAL_URL || env?.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8002";
  }
  return env?.NEXT_PUBLIC_API_URL || "";
}

function readCsrfCookie(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)bw_ws_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { csrfToken?: string } = {}
): Promise<T> {
  const base = getApiBaseUrl();
  const url = `${base}${path}`;
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const method = (options.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const token = options.csrfToken || readCsrfCookie();
    if (token) headers.set("X-CSRF-Token", token);
  }
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
    cache: options.cache ?? (typeof window === "undefined" ? "no-store" : "default"),
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: string; error?: string };
      detail = body.detail || body.error || detail;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(res.status, detail);
  }
  return (await res.json()) as T;
}

export const api = {
  overview: () => apiFetch<OverviewResponse>("/api/v2/overview"),
  commodities: (params?: { range?: string; category?: string; include_history?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.range) qs.set("range", params.range);
    if (params?.category) qs.set("category", params.category);
    if (params?.include_history) qs.set("include_history", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<CommoditiesListResponse>(`/api/v2/commodities${suffix}`);
  },
  commodityDetail: (id: string) =>
    apiFetch<{ data: CommodityDetail }>(`/api/v2/commodities/${encodeURIComponent(id)}`),
  librarySeries: (params?: {
    q?: string;
    source?: string;
    dataset?: string;
    indicator?: string;
    entity?: string;
    company?: boolean;
    page?: number;
    page_size?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.source) qs.set("source", params.source);
    if (params?.dataset) qs.set("dataset", params.dataset);
    if (params?.indicator) qs.set("indicator", params.indicator);
    if (params?.entity) qs.set("entity", params.entity);
    if (params?.company) qs.set("company", "true");
    if (params?.page) qs.set("page", String(params.page));
    if (params?.page_size) qs.set("page_size", String(params.page_size));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<LibrarySeriesListResponse>(`/api/v2/library/series${suffix}`);
  },
  libraryDetail: (id: string) =>
    apiFetch<LibrarySeriesDetail>(`/api/v2/library/series/${encodeURIComponent(id)}`),
  sources: () => apiFetch<SourcesCatalogResponse>("/api/v2/sources"),
  references: (params?: { q?: string; type?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.type) qs.set("type", params.type);
    if (params?.page) qs.set("page", String(params.page));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiFetch<GlobalReferenceListResponse>(`/api/v2/references${suffix}`);
  },
  referenceDetail: (id: string) =>
    apiFetch<GlobalReferenceDetail>(`/api/v2/references/${encodeURIComponent(id)}`),
  search: (q: string) =>
    apiFetch<UnifiedSearchResponse>(`/api/v2/search?q=${encodeURIComponent(q)}`),
  changelog: () => apiFetch<ChangelogEntry[]>("/api/v2/changelog"),
  blogList: () => apiFetch<BlogArticle[]>("/api/v2/blog"),
  blogDetail: (slug: string) =>
    apiFetch<BlogArticle>(`/api/v2/blog/${encodeURIComponent(slug)}`),
  workspace: {
    session: () => apiFetch<WorkspaceSessionResponse>("/api/v2/workspace/session"),
    register: (username: string, password: string) =>
      apiFetch<{ username: string; recovery_code: string; csrf_token: string }>(
        "/api/v2/workspace/auth/register",
        { method: "POST", body: JSON.stringify({ username, password }) }
      ),
    login: (username: string, password: string) =>
      apiFetch<{ username: string; csrf_token: string }>("/api/v2/workspace/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      }),
    recover: (username: string, recovery_code: string, password: string) =>
      apiFetch<{ username: string; recovery_code: string; csrf_token: string }>(
        "/api/v2/workspace/auth/recover",
        { method: "POST", body: JSON.stringify({ username, recovery_code, password }) }
      ),
    logout: (csrfToken?: string) =>
      apiFetch<{ ok: boolean }>("/api/v2/workspace/auth/logout", { method: "POST", csrfToken }),
    searchCompanies: (q: string) =>
      apiFetch<{ companies: CompanySearchMatch[]; stale: boolean }>(
        `/api/v2/workspace/companies/search?q=${encodeURIComponent(q)}`
      ),
    listReports: () => apiFetch<CompanyReportSummary[]>("/api/v2/workspace/reports"),
    openReport: (cik: string, csrfToken?: string) =>
      apiFetch<CompanyReportSummary>("/api/v2/workspace/reports", {
        method: "POST",
        body: JSON.stringify({ cik }),
        csrfToken,
      }),
    getReport: (reportId: string) =>
      apiFetch<CompanyReportPayload>(`/api/v2/workspace/reports/${encodeURIComponent(reportId)}`),
    askReport: (
      reportId: string,
      payload: { question: string; provider?: string; previous_message_id?: string | null; consent?: boolean },
      csrfToken?: string
    ) =>
      apiFetch<{ id: string; question: string; provider: string; result: Record<string, unknown>; created_at: number }>(
        `/api/v2/workspace/reports/${encodeURIComponent(reportId)}/ask`,
        { method: "POST", body: JSON.stringify(payload), csrfToken }
      ),
    calculateReport: (
      reportId: string,
      payload: { metric: string; operation: string; start?: string | null; end?: string | null; frequency?: string },
      csrfToken?: string
    ) =>
      apiFetch<{ result: Record<string, unknown> }>(
        `/api/v2/workspace/reports/${encodeURIComponent(reportId)}/calculate`,
        { method: "POST", body: JSON.stringify(payload), csrfToken }
      ),
    providers: () =>
      apiFetch<{
        providers: WorkspaceProviderInfo[];
        connections: WorkspaceConnection[];
        default_provider: string;
      }>("/api/v2/workspace/providers"),
    connectProvider: (provider: string, api_key: string, consent: boolean, csrfToken?: string) =>
      apiFetch<{ connections: WorkspaceConnection[] }>("/api/v2/workspace/providers", {
        method: "POST",
        body: JSON.stringify({ provider, api_key, consent }),
        csrfToken,
      }),
    removeProvider: (provider: string, csrfToken?: string) =>
      apiFetch<{ connections: WorkspaceConnection[] }>(
        `/api/v2/workspace/providers/${encodeURIComponent(provider)}`,
        { method: "DELETE", csrfToken }
      ),
    setDefaultProvider: (provider: string, csrfToken?: string) =>
      apiFetch<{ default_provider: string }>("/api/v2/workspace/providers/default", {
        method: "PUT",
        body: JSON.stringify({ provider }),
        csrfToken,
      }),
    profile: (period: "month" | "all" = "month") =>
      apiFetch<{ usage: Record<string, unknown>; limits: Record<string, unknown> }>(
        `/api/v2/workspace/profile?period=${period}`
      ),
    updateProfile: (daily_limit: number, paused: boolean, csrfToken?: string) =>
      apiFetch<{ usage: Record<string, unknown>; limits: Record<string, unknown> }>(
        "/api/v2/workspace/profile",
        { method: "PUT", body: JSON.stringify({ daily_limit, paused }), csrfToken }
      ),
  },
};
