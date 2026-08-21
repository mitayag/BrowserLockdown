#!/usr/bin/env bash
# Quick manual smoke check for Phase 0 services.
# Usage: ./infrastructure/scripts/check-services.sh

set -u

API_URL="${API_URL:-http://localhost:4000}"
WEB_URL="${WEB_URL:-http://localhost:3002}"

echo "== API liveness =="
curl -fsS "${API_URL}/api/health/live" || echo "  -> FAILED"
echo

echo "== API full health (database / redis / minio) =="
curl -fsS "${API_URL}/api/health" || echo "  -> FAILED (expected if a dependency is down)"
echo

echo "== Web health =="
curl -fsS "${WEB_URL}/api/health" || echo "  -> FAILED"
echo

echo "== Web landing page (HTTP status) =="
curl -fsS -o /dev/null -w "  HTTP %{http_code}\n" "${WEB_URL}/" || echo "  -> FAILED"
