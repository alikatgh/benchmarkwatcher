#!/usr/bin/env bash
# Zero-downtime Hetzner deployment script for BenchmarkWatcher modern stack
# (FastAPI v2 on 127.0.0.1:8002 + Next.js standalone on 127.0.0.1:3000).
#
# Preserves existing production data/, .env, instance/, legacy Flask service
# (:8001), daily fetch timers, and all sibling sites in /etc/caddy/Caddyfile.
#
# Usage (as root on your Hetzner host):
#   bash /home/benchmarkwatcher/app/infra/hetzner/deploy_modern_hetzner.sh [branch]
set -euo pipefail

APP_USER="${APP_USER:-benchmarkwatcher}"
APP_DIR="${APP_DIR:-/home/benchmarkwatcher/app}"
BRANCH="${1:-main}"

echo "==> Checking prerequisites (Node 22, pnpm, Python venv)"
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/^v//' | cut -d. -f1)" -lt 20 ]; then
  echo "ERROR: Node.js 20+ (recommended 22) is required on PATH." >&2
  exit 1
fi
if ! command -v pnpm >/dev/null 2>&1; then
  corepack enable || npm install -g pnpm
fi

echo "==> Updating checkout in ${APP_DIR} (${BRANCH})"
runuser -u "${APP_USER}" -- git -C "${APP_DIR}" fetch origin "${BRANCH}"
runuser -u "${APP_USER}" -- git -C "${APP_DIR}" checkout "${BRANCH}"
runuser -u "${APP_USER}" -- git -C "${APP_DIR}" pull --ff-only origin "${BRANCH}"

echo "==> Installing FastAPI v2 Python dependencies into existing venv"
runuser -u "${APP_USER}" -- "${APP_DIR}/venv/bin/pip" install --quiet -r "${APP_DIR}/apps/api/requirements.txt"

echo "==> Installing pnpm workspace packages and building Next.js standalone bundle"
runuser -u "${APP_USER}" -- bash -c "cd '${APP_DIR}' && pnpm install --frozen-lockfile --filter @benchmarkwatcher/web... --filter @benchmarkwatcher/ui... --filter @benchmarkwatcher/api-client..."
runuser -u "${APP_USER}" -- bash -c "cd '${APP_DIR}' && NEXT_TELEMETRY_DISABLED=1 pnpm --filter @benchmarkwatcher/web build"
runuser -u "${APP_USER}" -- rm -rf "${APP_DIR}/apps/web/.next/standalone/apps/web/.next/static"
runuser -u "${APP_USER}" -- cp -r "${APP_DIR}/apps/web/.next/static" "${APP_DIR}/apps/web/.next/standalone/apps/web/.next/static"

echo "==> Installing/updating systemd units"
install -d -o "${APP_USER}" -g "${APP_USER}" -m 750 "${APP_DIR}/instance" "${APP_DIR}/tmp"
install -m 644 "${APP_DIR}/infra/hetzner/benchmarkwatcher-api.service" /etc/systemd/system/benchmarkwatcher-api.service
install -m 644 "${APP_DIR}/infra/hetzner/benchmarkwatcher-web.service" /etc/systemd/system/benchmarkwatcher-web.service
systemctl daemon-reload
systemctl enable --now benchmarkwatcher-api benchmarkwatcher-web
systemctl restart benchmarkwatcher-api benchmarkwatcher-web

echo "==> Verifying loopback health checks"
sleep 2
curl --fail --silent --show-error http://127.0.0.1:8002/api/v2/health
echo ""
curl --fail --silent --output /dev/null --write-out "Next.js / -> HTTP %{http_code}\n" http://127.0.0.1:3000/

echo ""
echo "Modern stack services are live on loopback (:8002 API v2, :3000 Next.js)."
echo "Next: update the benchmarkwatcher.online block in /etc/caddy/Caddyfile using"
echo "docs/MIGRATION_MODERN_STACK.md (preserving all sibling sites) and run:"
echo "  caddy validate --config /etc/caddy/Caddyfile && systemctl reload caddy"
