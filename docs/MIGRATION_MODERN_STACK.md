# Modern Stack Architecture & Zero-Downtime Cutover Guide

BenchmarkWatcher's modern stack separates the web interface from the Python data & SEC domain layer while preserving 100% compatibility with existing daily fetchers (`scripts/fetch_daily_data.py`), JSON commodity histories, `public-library.sqlite3`, and `workspace.sqlite3`.

## Monorepo Layout

| Package | Stack | Responsibility |
| --- | --- | --- |
| `apps/api` | FastAPI + Pydantic v2 + Uvicorn | Typed `/api/v2/*` JSON & CSV endpoints, OpenAPI 3.1 schema, HttpOnly cookie + CSRF workspace auth |
| `packages/api-client` | TypeScript | Shared strictly typed API v2 SDK aligned with `apps/api/schemas.py` |
| `packages/ui` | React 19 + Tailwind CSS v4 + Radix UI + CVA | Single semantic token layer (6 appearances, 3 historical-change palettes, tabular numerals, SVG `BrandMark`) |
| `apps/web` | Next.js 15 App Router (standalone) + TanStack Query/Table + Lightweight Charts v5 + D3 v7 | SSR/SEO public library, interactive charts, command palette (`⌘K`), and Company Research Workspace |

## Local Development (Isolated Synthetic Data)

```bash
# Terminal 1 — FastAPI v2 with synthetic commodities, SQLite library, and SEC fixtures
.venv/bin/python -m apps.api.dev_fixture --port 8002

# Terminal 2 — Next.js App Router web app
pnpm --filter @benchmarkwatcher/web dev
```

Visit `http://localhost:3000` (API OpenAPI docs at `http://127.0.0.1:8002/api/v2/docs`).

## Strangler-Fig Cutover Behind Caddy

Because the legacy Flask app runs on `127.0.0.1:8001`, you can cut over traffic route-by-route behind Caddy with instant rollback:

```caddyfile
benchmarkwatcher.online {
    encode zstd gzip

    # 1. Always route typed API v2 to FastAPI
    handle /api/v2/* {
        reverse_proxy 127.0.0.1:8002
    }

    # 2. Next.js static assets
    handle /_next/* {
        reverse_proxy 127.0.0.1:3000
    }

    # 3. Cut over waves cleanly (or route all non-legacy paths to :3000)
    @modern_web {
        path / /sources /changelog /blog* /help /support /privacy /commodity/* /data* /companies* /references* /workspace* /robots.txt /sitemap.xml
    }
    handle @modern_web {
        reverse_proxy 127.0.0.1:3000
    }

    # 4. Keep legacy /api/commodities and /internal/api/commodities for existing mobile & bot clients
    handle {
        reverse_proxy 127.0.0.1:8001
    }
}
```

## Automated Hetzner Deploy (GitHub Actions)

`.github/workflows/deploy-modern.yml` deploys automatically on pushes to `main` (and via manual **Run workflow**) once you add these GitHub Repository Secrets (**Settings → Secrets and variables → Actions**):

- `HETZNER_HOST` — your Hetzner server IP or hostname
- `HETZNER_SSH_KEY` — the private SSH key authorized on the host
- `HETZNER_USER` *(optional, defaults to `root`)*
- `HETZNER_HOST_KEY` *(optional, pinned `ssh-keyscan` line for strict host key verification)*

## Verification Gates

```bash
node scripts/check-vocab.js --fail-on-warn
.venv/bin/python -m pytest tests/test_api_v2.py -v
pnpm --filter @benchmarkwatcher/api-client typecheck
pnpm --filter @benchmarkwatcher/web typecheck
pnpm --filter @benchmarkwatcher/web test
pnpm --filter @benchmarkwatcher/web build
```
