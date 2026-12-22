"""Structured changelog and editorial articles for API v2 and the Next.js web app.

All copy follows docs/ui-vocabulary.md: historical benchmark and reference
observations only, with zero forecasting, advisory, or trading framing.
"""
from __future__ import annotations

CHANGELOG_ENTRIES = [
    {
        "id": "modern-stack-v2",
        "date": "2026-12-22",
        "title": "Unified React 19 + Tailwind v4 web workspace and FastAPI v2",
        "tag": "Platform",
        "summary": (
            "Migrated the web workspace onto Next.js App Router, a unified Tailwind CSS v4 "
            "design system, TanStack Table, Lightweight Charts, and a typed FastAPI v2 API "
            "backed by the same SQLite public library and daily data fetchers."
        ),
        "highlights": [
            "Replaced 54 Jinja templates, 20 legacy stylesheets, and dual Tailwind v3/v4 builds with one semantic Tailwind v4 token system supporting all six appearances and three historical-change palettes.",
            "Introduced FastAPI /api/v2 with Pydantic v2 validation and an OpenAPI 3.1 schema shared across web and native clients while keeping existing SQLite databases and fetchers untouched.",
            "Upgraded the benchmarks table to TanStack Table with saved views, column visibility, instant search, range windows, inline D3 sparklines, and CSV export.",
            "Upgraded commodity detail pages with interactive canvas time-series charts, multi-series comparison overlays, exact-date nowrap cards, and D3 distribution and monthly calendar views.",
            "Added route-by-route Caddy strangler-fig deployment configuration and automated CI checks.",
        ],
        "article_slug": "a-clearer-research-workspace",
    },
    {
        "id": "reui-workspace",
        "date": "2026-10-19",
        "title": "Clearer search, filters and display settings",
        "tag": "Workspace",
        "summary": (
            "Global Ctrl/⌘+K workspace search, accessible filter selectors, and live previews "
            "for six appearances and three historical-change color palettes."
        ),
        "highlights": [
            "Search benchmarks, datasets, and local research notes from the shared header with keyboard navigation.",
            "Display settings previews six appearances (Light, Dark, Mono light, Mono dark, Terminal, Paper) and three historical-change palettes.",
            "Exact values, units, source dates, and attribution remain visible alongside every chart and table.",
        ],
        "article_slug": "a-clearer-research-workspace",
    },
    {
        "id": "pele-source-diagrams",
        "date": "2026-10-18",
        "title": "Source lineage diagrams beside saved histories",
        "tag": "Provenance",
        "summary": (
            "Added ordered source-lineage paths showing how published series and SEC filings "
            "flow into saved observations, charts, and company research reports."
        ),
        "highlights": [
            "Trace publishers, source vintages, units, and reporting periods directly beside charts and tables.",
            "Ordered source steps remain readable and keyboard-navigable without external requests.",
            "Aligned compact range, chart, and quick-visual controls for consistent sizing and spacing.",
        ],
        "article_slug": "pele-source-diagrams",
    },
    {
        "id": "homepage-library",
        "date": "2026-10-08",
        "title": "A homepage for the full data library",
        "tag": "Library",
        "summary": (
            "Unified collection overview for commodity benchmarks, country and agricultural "
            "histories, and SEC company disclosures with direct browse tiles."
        ),
        "highlights": [
            "Counts come directly from saved, published SQLite data and explicitly identify what they measure.",
            "Held or unpopulated datasets are excluded from public inventory counts, searches, and CSV exports.",
            "Added direct entry points for comparisons, charts, CSV exports, local notes, and company research.",
        ],
        "article_slug": "explore-the-whole-library",
    },
    {
        "id": "historical-data-expansion",
        "date": "2026-10-08",
        "title": "Nine more FAOSTAT datasets and source-rights controls",
        "tag": "Data",
        "summary": (
            "Added 51,246 histories and 916,719 observations across land cover, agricultural credit, "
            "foreign investment, emissions, government expenditure, and machinery."
        ),
        "highlights": [
            "FAOSTAT imports preserve available annual country history within 1900–2025 with source-vintage evidence.",
            "Source directory distinguishes discovered domains, supported readers, saved observations, and held domains.",
            "Catalogued 7,868 US-GAAP financial concepts with resumable SEC batch maintenance.",
        ],
        "article_slug": "a-public-data-library-for-country-and-company-research",
    },
    {
        "id": "public-data-library",
        "date": "2026-10-07",
        "title": "A searchable public data library",
        "tag": "Data",
        "summary": (
            "Launched searchable local SQLite coverage across World Bank WDI, FAOSTAT, and "
            "SEC company financial disclosures with exact observation tables and CSV exports."
        ),
        "highlights": [
            "World Bank WDI covers 217 economies and 1,488 populated eligible indicators.",
            "Companies groups SEC disclosures by CIK across reporting companies with filing accession links.",
            "Missing periods remain visible gaps and reported zero values are preserved verbatim.",
        ],
        "article_slug": "a-public-data-library-for-country-and-company-research",
    },
    {
        "id": "company-research-launch",
        "date": "2026-10-02",
        "title": "SEC company research workspace and new brand mark",
        "tag": "Research",
        "summary": (
            "Search US public companies by ticker or name, inspect annual, quarterly, and trailing-year "
            "SEC financials with filing links, and ask source-backed questions beside your report."
        ),
        "highlights": [
            "Introduced the BenchmarkWatcher mark: a steady reference stem with three observation points.",
            "Immutable company snapshots keep fiscal periods, units, derivation methods, and SEC filing URLs together.",
            "Optional user-connected AI provider keys are stored encrypted at rest with explicit per-question consent.",
        ],
        "article_slug": "company-research-from-sec-filings",
    },
]

BLOG_ARTICLES = [
    {
        "slug": "a-clearer-research-workspace",
        "date": "2026-10-19",
        "title": "A clearer research workspace",
        "category": "Workspace",
        "reading_minutes": 4,
        "summary": (
            "Search benchmarks, datasets, and local notes with Ctrl/⌘+K, preview six themes "
            "and three historical-change palettes, and inspect saved data in a unified React 19 workspace."
        ),
        "sections": [
            {
                "heading": "One keyboard shortcut across the whole library",
                "paragraphs": [
                    "Press Ctrl+K or ⌘+K from any page to jump straight to a commodity benchmark, a saved dataset, a country series, or a workspace view. Results group by collection and keep source units and latest dates visible before you open a page.",
                    "Browser-local watchlists and research notes live alongside the public catalog so you can bookmark series and record methodology reminders without creating an account.",
                ],
            },
            {
                "heading": "Six themes built for long reading sessions",
                "paragraphs": [
                    "Every surface shares one Tailwind v4 semantic token sheet. Switch between Warm cream Light, low-light Dark, high-contrast Mono light and Mono dark, amber Terminal, and warm Paper.",
                    "Historical-change badges also adapt independently between Green up, Red up, and Neutral monochrome, while every numerical cell uses tabular numerals so columns stay aligned.",
                ],
            },
        ],
    },
    {
        "slug": "pele-source-diagrams",
        "date": "2026-10-18",
        "title": "Follow the source with lineage diagrams",
        "category": "Provenance",
        "reading_minutes": 3,
        "summary": (
            "Trace a published series, SEC filing, or observation table back to its publisher, "
            "unit definition, and refresh date."
        ),
        "sections": [
            {
                "heading": "Provenance next to every number",
                "paragraphs": [
                    "Every figure in BenchmarkWatcher traces back to a retained source row. Lineage steps show the originating publisher, dataset vintage, local archive checkpoint, and display calculation so you can audit how a chart or table row was assembled.",
                    "Source steps render as structured, accessible markup with zero hidden requests to external data or AI services.",
                ],
            },
        ],
    },
    {
        "slug": "explore-the-whole-library",
        "date": "2026-10-08",
        "title": "A homepage for the whole library",
        "category": "Library",
        "reading_minutes": 4,
        "summary": (
            "Browse commodity benchmarks, World Bank and FAOSTAT country histories, and SEC "
            "company disclosures from one transparent overview."
        ),
        "sections": [
            {
                "heading": "Counts that state what they measure",
                "paragraphs": [
                    "Homepage totals are read directly from the saved public SQLite index. Commodity JSON series, country and agricultural histories, and SEC company disclosures are counted separately so overlapping catalogs are never double-counted.",
                    "Any dataset held for source-rights review is excluded from public totals, search results, and CSV downloads.",
                ],
            },
        ],
    },
    {
        "slug": "a-public-data-library-for-country-and-company-research",
        "date": "2026-10-07",
        "title": "A public data library for country and company research",
        "category": "Data",
        "reading_minutes": 5,
        "summary": (
            "Search World Bank, FAOSTAT, and SEC histories with exact decimals, footnotes, "
            "revision tracking, and attribution-preserving CSV exports."
        ),
        "sections": [
            {
                "heading": "Built for historical verification",
                "paragraphs": [
                    "Public data often arrives with revisions, footnotes, and missing years. BenchmarkWatcher keeps missing periods as visible gaps, preserves reported zero values, and records historical observation revisions whenever a publisher updates an earlier figure.",
                    "Every CSV download carries the exact source URL, unit, publisher name, attribution text, license, and metadata JSON alongside the observation rows.",
                ],
            },
        ],
    },
    {
        "slug": "company-research-from-sec-filings",
        "date": "2026-10-02",
        "title": "From a ticker to the filing behind a number",
        "category": "Research",
        "reading_minutes": 5,
        "summary": (
            "Look up a reporting company by name or ticker, inspect annual and quarterly SEC "
            "disclosures, verify filing accessions, and run deterministic calculations."
        ),
        "sections": [
            {
                "heading": "Immutable filing snapshots",
                "paragraphs": [
                    "Opening a company in the authenticated Research Workspace creates an immutable snapshot pinned to exact SEC EDGAR filing accessions. Clicking any reported number reveals its fiscal period, reporting form, filing date, derivation method, and direct SEC source link.",
                    "Deterministic arithmetic runs locally on exact backend numbers—never on rounded display text—and optional BYOK AI commentary cites exact evidence markers like [S1].",
                ],
            },
        ],
    },
    {
        "slug": "d3-charts-and-visual-explorer",
        "date": "2026-10-02",
        "title": "More ways to read the same observations",
        "category": "Visualization",
        "reading_minutes": 4,
        "summary": (
            "Combine interactive time-series charts with value distributions, monthly heatmaps, "
            "and exact-observation tables without hiding source dates or publication gaps."
        ),
        "sections": [
            {
                "heading": "Choose the visual that fits the question",
                "paragraphs": [
                    "Interactive time-series charts let you inspect daily and monthly histories across 1W to ALL windows, switch between raw values and percentage change from window start, and overlay multiple benchmarks side by side.",
                    "Below the primary chart, D3 distribution histograms and monthly summary grids let you examine spread and seasonal history while keeping every underlying observation exportable to CSV.",
                ],
            },
        ],
    },
    {
        "slug": "a-workspace-for-benchmark-research",
        "date": "2026-09-27",
        "title": "A workspace for benchmark research",
        "category": "Workspace",
        "reading_minutes": 4,
        "summary": (
            "Keep watchlists, review statuses, tags, citations, and benchmark snapshots in a portable "
            "browser-local research notebook alongside the live table."
        ),
        "sections": [
            {
                "heading": "Local-first research notes with JSON portability",
                "paragraphs": [
                    "Benchmark research rarely ends at a single chart. Analysts track review statuses, record methodology caveats, attach source citations, and bookmark groups of commodities for side-by-side comparison.",
                    "BenchmarkWatcher stores local notes, watchlists, and saved views right in your browser with one-click JSON export and import so your work stays private and portable.",
                ],
            },
        ],
    },
    {
        "slug": "using-jev-for-workbook-analysis",
        "date": "2026-10-02",
        "title": "Deterministic calculation behind every workbook answer",
        "category": "Research",
        "reading_minutes": 4,
        "summary": (
            "Separate exact backend financial arithmetic from narrative explanation so every reported "
            "ratio, growth rate, and period comparison can be verified against source filings."
        ),
        "sections": [
            {
                "heading": "Arithmetic first, narrative second",
                "paragraphs": [
                    "Financial tables should never rely on an LLM to add or divide reported numbers. Every calculation in BenchmarkWatcher runs deterministically on exact backend observations before any optional commentary is generated.",
                    "When you connect your own provider key, the model receives only bounded, source-cited evidence rows and explicit per-question consent.",
                ],
            },
        ],
    },
    {
        "slug": "a-new-mark-for-benchmarkwatcher",
        "date": "2026-10-02",
        "title": "A new mark for BenchmarkWatcher",
        "category": "Design",
        "reading_minutes": 2,
        "summary": (
            "Designing a geometric mark—a steady reference stem anchored by three observation points—"
            "that stays sharp from 16px favicons to full-bleed headers."
        ),
        "sections": [
            {
                "heading": "Steady geometry across light, dark, and monochrome themes",
                "paragraphs": [
                    "A reference tool needs a mark that reads cleanly at toolbar scale without decorative noise. The BenchmarkWatcher emblem pairs a vertical reference baseline with three measured observation points.",
                    "Because it inherits semantic CSS tokens, the mark adapts automatically across Warm Light, Low-light Dark, Monochrome, Terminal, and Paper appearances.",
                ],
            },
        ],
    },
    {
        "slug": "public-data-around-the-world",
        "date": "2026-10-03",
        "title": "Public data around the world",
        "category": "Data",
        "reading_minutes": 4,
        "summary": (
            "Bringing together World Bank WDI indicators, FAOSTAT agricultural series, and central-bank "
            "reference rates under consistent units and transparent reuse terms."
        ),
        "sections": [
            {
                "heading": "One interface for global reference series",
                "paragraphs": [
                    "International statistical agencies publish invaluable open histories, but their portals vary widely in schema, update cadence, and download format.",
                    "Our Source Catalog and Global References directory keep every publisher's attribution, license, refresh date, and exact unit side by side so cross-country comparisons stay grounded in primary data.",
                ],
            },
        ],
    },
    {
        "slug": "research-on-each-device",
        "date": "2026-10-03",
        "title": "Research that adapts across every device",
        "category": "Workspace",
        "reading_minutes": 3,
        "summary": (
            "From compact mobile cards and touch-friendly drawers to dense multi-column desktop tables "
            "with keyboard shortcuts and resizable detail panels."
        ),
        "sections": [
            {
                "heading": "Built for both quick checks and deep sessions",
                "paragraphs": [
                    "On wide screens, BenchmarkWatcher pairs a collapsible icon rail with a dense sortable table and a resizable slide-over inspection drawer. On phones and tablets, controls fold into clean drawers and stacked observation cards.",
                    "Keyboard shortcuts including ⌘K, /, ?, Shift+T, J/K, and S keep desktop workflows fast while maintaining accessible touch targets on mobile.",
                ],
            },
        ],
    },
    {
        "slug": "benchmarks-on-a-small-screen",
        "date": "2026-10-03",
        "title": "Reading benchmarks clearly on a small screen",
        "category": "Design",
        "reading_minutes": 3,
        "summary": (
            "How tabular numerals, non-breaking ISO dates, compact density modes, and responsive charts "
            "preserve legibility without truncating critical units."
        ),
        "sections": [
            {
                "heading": "No wrapped ISO dates or jittering numbers",
                "paragraphs": [
                    "Small screens expose every typographic shortcut: dates break mid-month, misaligned decimals slow scanning, and crowded toolbars push charts below the fold.",
                    "Using Geist for crisp UI hierarchy paired with JetBrains Mono tabular numerals keeps every price, percentage delta, and observation date crisp and scannable at any viewport width.",
                ],
            },
        ],
    },
]
