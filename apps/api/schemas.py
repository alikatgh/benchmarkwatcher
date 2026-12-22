"""Pydantic v2 contracts for BenchmarkWatcher API v2 (OpenAPI 3.1 source of truth)."""
from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    api_version: str = "2.0"
    workspace_enabled: bool = False


class HistoryPoint(BaseModel):
    date: str
    price: float
    period: Optional[str] = None


class DescriptiveStats(BaseModel):
    abs_change_1_obs: Optional[float] = None
    pct_change_1_obs: Optional[float] = None
    abs_change_30_obs: Optional[float] = None
    pct_change_30_obs: Optional[float] = None
    abs_change_1y_obs: Optional[float] = None
    pct_change_1y_obs: Optional[float] = None
    high: Optional[float] = None
    low: Optional[float] = None
    average: Optional[float] = None
    observation_count: Optional[int] = None


class CommoditySummary(BaseModel):
    id: str
    name: str
    category: str
    price: Optional[float] = None
    date: Optional[str] = None
    prev_price: Optional[float] = None
    prev_date: Optional[str] = None
    change: Optional[float] = None
    change_percent: Optional[float] = None
    currency: str = "USD"
    unit: str = ""
    frequency: str = "daily"
    source_name: str = ""
    source_url: str = ""
    source_type: str = ""
    updated_at: Optional[str] = None
    sparkline: list[HistoryPoint] = Field(default_factory=list)
    history: Optional[list[HistoryPoint]] = None


class DistributionBin(BaseModel):
    start: float
    end: float
    count: int


class MonthlyAverage(BaseModel):
    year: int
    month: int
    average: float
    count: int


class CommodityDetail(CommoditySummary):
    history: list[HistoryPoint] = Field(default_factory=list)
    derived_stats: DescriptiveStats = Field(default_factory=DescriptiveStats)
    distribution: list[DistributionBin] = Field(default_factory=list)
    monthly_summary: list[MonthlyAverage] = Field(default_factory=list)
    source_steps: list[dict[str, str]] = Field(default_factory=list)


class MarketSummary(BaseModel):
    total: int = 0
    up: int = 0
    down: int = 0
    flat: int = 0
    unavailable: int = 0
    latest_date: Optional[str] = None
    top_risers: list[CommoditySummary] = Field(default_factory=list)
    top_fallers: list[CommoditySummary] = Field(default_factory=list)


class CommoditiesListMeta(BaseModel):
    count: int
    range: str
    category: Optional[str] = None
    since: Optional[str] = None
    partial: bool = False
    include_history: bool = False
    categories: list[str] = Field(default_factory=list)
    summary: Optional[MarketSummary] = None


class CommoditiesListResponse(BaseModel):
    data: list[CommoditySummary]
    meta: CommoditiesListMeta


class CommodityDetailResponse(BaseModel):
    data: CommodityDetail


class DatasetSummary(BaseModel):
    source: str
    publisher: str
    dataset: str
    name: str
    checked_at: Optional[str] = None
    series_count: int = 0
    entity_count: int = 0
    indicator_count: int = 0
    observation_count: int = 0


class CoverageOverview(BaseModel):
    status: Literal["available", "empty", "unavailable"] = "empty"
    dataset_count: Optional[int] = 0
    observation_count: Optional[int] = 0
    history_count: Optional[int] = 0
    country_histories: Optional[int] = 0
    company_histories: Optional[int] = 0
    companies: Optional[int] = 0
    country_dataset_count: Optional[int] = 0
    commodity_count: int = 0
    datasets: list[DatasetSummary] = Field(default_factory=list)


class OverviewResponse(BaseModel):
    coverage: CoverageOverview
    featured: list[CommoditySummary] = Field(default_factory=list)
    market_summary: MarketSummary = Field(default_factory=MarketSummary)


class PaginationMeta(BaseModel):
    page: int
    pages: int
    total: int
    start: int
    end: int
    page_size: int


class TaxonomyNotice(BaseModel):
    notice: str
    url: str = ""


class LibrarySeriesRow(BaseModel):
    id: Optional[str] = None
    source: Optional[str] = None
    publisher: Optional[str] = None
    dataset: Optional[str] = None
    dataset_name: Optional[str] = None
    entity_type: Optional[str] = None
    entity_id: str
    entity_name: str
    indicator_id: Optional[str] = None
    indicator_name: Optional[str] = None
    unit: Optional[str] = None
    last_period: Optional[str] = None
    last_value: Optional[float] = None
    last_display_value: Optional[Any] = None
    last_status: Optional[str] = None
    last_note: Optional[str] = None
    observation_count: int = 0
    series_count: Optional[int] = None
    checked_at: Optional[str] = None
    source_url: Optional[str] = None
    attribution: Optional[str] = None
    license: Optional[str] = None


class LibrarySeriesListResponse(BaseModel):
    records: list[LibrarySeriesRow]
    datasets: list[DatasetSummary]
    pagination: PaginationMeta
    company: bool = False
    grouped: bool = False
    entity_id: Optional[str] = None
    entity_name: Optional[str] = None
    taxonomy_notices: list[TaxonomyNotice] = Field(default_factory=list)


class LibraryObservation(BaseModel):
    period: str
    date: str
    value: float
    display_value: Any
    source_url: Optional[str] = None
    status: str = ""
    footnote: str = ""
    metadata: dict[str, Any] = Field(default_factory=dict)


class LibrarySeriesDetail(BaseModel):
    id: str
    source: str
    publisher: str
    dataset: str
    dataset_name: str
    entity_type: str
    entity_id: str
    entity_name: str
    indicator_id: str
    indicator_name: str
    unit: str = ""
    observation_count: int = 0
    revision_count: int = 0
    checked_at: Optional[str] = None
    source_url: Optional[str] = None
    attribution: Optional[str] = None
    license: Optional[str] = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    taxonomy_notices: list[TaxonomyNotice] = Field(default_factory=list)
    history: list[LibraryObservation] = Field(default_factory=list)


class SourceCatalogEntry(BaseModel):
    id: str
    name: str
    country_or_region: str = ""
    category: str = ""
    readiness: str = ""
    readiness_label: str = ""
    access: str = ""
    access_label: str = ""
    url: str = ""
    notes: str = ""
    series_count: int = 0


class SourcesCatalogResponse(BaseModel):
    publishers: list[SourceCatalogEntry]
    saved_datasets: list[DatasetSummary]
    readiness_counts: dict[str, int] = Field(default_factory=dict)
    access_counts: dict[str, int] = Field(default_factory=dict)
    total_publishers: int = 0


class GlobalReferenceRow(BaseModel):
    id: str
    name: str
    country: str = ""
    country_code: str = ""
    reference_type: str = ""
    reference_type_label: str = ""
    source_id: str = ""
    source_name: str = ""
    unit: str = ""
    frequency: str = ""
    latest_date: Optional[str] = None
    latest_period: Optional[str] = None
    latest_value: Optional[float] = None
    observation_count: int = 0
    checked_on: Optional[str] = None


class GlobalReferenceListResponse(BaseModel):
    records: list[GlobalReferenceRow]
    pagination: PaginationMeta
    types: dict[str, str] = Field(default_factory=dict)
    available: int = 0
    country_count: int = 0


class GlobalReferenceDetail(GlobalReferenceRow):
    source_url: str = ""
    license: str = ""
    attribution: str = ""
    notes: str = ""
    history: list[HistoryPoint] = Field(default_factory=list)


class SearchResultItem(BaseModel):
    id: str
    kind: Literal["commodity", "dataset", "company", "reference", "page"]
    title: str
    subtitle: str = ""
    href: str
    badge: str = ""
    meta: str = ""


class UnifiedSearchResponse(BaseModel):
    query: str
    results: list[SearchResultItem]


class ChangelogEntry(BaseModel):
    id: str
    date: str
    title: str
    tag: str
    summary: str
    highlights: list[str]
    article_slug: Optional[str] = None


class BlogArticle(BaseModel):
    slug: str
    date: str
    title: str
    summary: str
    category: str
    reading_minutes: int
    sections: list[dict[str, Any]]


# --- Workspace (Authenticated Company Research) ---


class WorkspaceSessionResponse(BaseModel):
    enabled: bool
    authenticated: bool
    username: Optional[str] = None
    default_provider: Optional[str] = None
    csrf_token: str = ""
    providers: list[dict[str, Any]] = Field(default_factory=list)


class AuthRegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=40)
    password: str = Field(..., min_length=12, max_length=256)


class AuthLoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=40)
    password: str = Field(..., min_length=1, max_length=256)


class AuthRecoverRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=40)
    recovery_code: str = Field(..., min_length=8, max_length=128)
    password: str = Field(..., min_length=12, max_length=256)


class AuthSuccessResponse(BaseModel):
    username: str
    recovery_code: Optional[str] = None
    csrf_token: str


class CompanySearchMatch(BaseModel):
    cik: str
    ticker: str = ""
    name: str
    exchange: str = ""


class CompanySearchResponse(BaseModel):
    companies: list[CompanySearchMatch]
    stale: bool = False


class CompanyReportSummary(BaseModel):
    id: str
    title: str
    cik: str
    created_at: int


class OpenReportRequest(BaseModel):
    cik: str = Field(..., pattern=r"^\d{10}$")


class ReportAskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1500)
    provider: str = "local"
    previous_message_id: Optional[str] = None
    consent: bool = False


class ReportCalculateRequest(BaseModel):
    metric: str
    operation: str
    start: Optional[str] = None
    end: Optional[str] = None
    frequency: str = "annual"


class ProviderConnectRequest(BaseModel):
    provider: str
    api_key: str = Field(..., min_length=6, max_length=512)
    consent: bool = False


class ProviderDefaultRequest(BaseModel):
    provider: str


class UsagePreferencesRequest(BaseModel):
    daily_limit: int = Field(..., ge=1, le=50)
    paused: bool = False
