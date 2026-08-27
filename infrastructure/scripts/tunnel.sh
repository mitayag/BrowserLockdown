#!/bin/bash
# Manage the Cloudflare tunnel for BrowserLockdown.
#
#   ./infrastructure/scripts/tunnel.sh           start ONE tunnel + set WEB_URL to it
#   ./infrastructure/scripts/tunnel.sh --local   kill tunnels + set WEB_URL to localhost
#
# Keeps exactly one tunnel running (kills stale/duplicate ones first) and keeps
# .env's WEB_URL in sync with it, then restarts the API.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ENV_FILE="$ROOT/.env"
TUNNEL_CMD="cloudflared tunnel --url http://localhost:3002"

require_cloudflared() {
  if ! command -v cloudflared >/dev/null 2>&1; then
    echo "Error: cloudflared not found. Install it with: brew install cloudflared" >&2
    exit 1
  fi
}

set_web_url() {
  local url="$1"
  if grep -q '^WEB_URL=' "$ENV_FILE"; then
    sed -i '' "s|^WEB_URL=.*|WEB_URL=$url|" "$ENV_FILE"
  else
    echo "WEB_URL=$url" >> "$ENV_FILE"
  fi
}

restart_api() {
  (cd "$ROOT" && docker compose up -d api)
}

kill_tunnels() {
  pkill -f 'cloudflared tunnel' 2>/dev/null || true
  sleep 1
}

if [[ "${1:-}" == "--local" ]]; then
  echo "Switching to local (no tunnel)…"
  kill_tunnels
  set_web_url "http://localhost:3002"
  restart_api
  echo "WEB_URL=http://localhost:3002 (API restarted)."
  exit 0
fi

require_cloudflared

echo "Stopping any existing tunnels…"
kill_tunnels

LOG="$(mktemp /tmp/browserlockdown-tunnel.XXXXXX.log)"
echo "Starting: $TUNNEL_CMD"
nohup $TUNNEL_CMD > "$LOG" 2>&1 &
echo "cloudflared pid $! (log: $LOG)"

URL=""
for _ in $(seq 1 40); do
  URL="$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" | head -1 || true)"
  [[ -n "$URL" ]] && break
  sleep 1
done

if [[ -z "$URL" ]]; then
  echo "Error: could not detect a tunnel URL." >&2
  echo "--- cloudflared log ---" >&2
  cat "$LOG" >&2
  exit 1
fi

echo "Tunnel URL: $URL"
set_web_url "$URL"
restart_api
echo "WEB_URL set to $URL (API restarted)."
echo "Keep this terminal/process alive while testing; log: $LOG"
