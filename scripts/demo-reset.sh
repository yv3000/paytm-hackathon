#!/usr/bin/env bash
set -euo pipefail
API_URL="${RESTOCK_API_URL:-http://localhost:${RESTOCK_API_PORT:-8000}}"
API_URL="${API_URL%/}"
curl --fail --silent --show-error -X POST "$API_URL/api/demo/reset" \
  -H 'Content-Type: application/json' \
  -d '{}' >/dev/null
printf 'Synthetic demo reset (audit history preserved).\n'
