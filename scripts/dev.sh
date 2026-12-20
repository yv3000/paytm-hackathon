#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT_DIR="$PWD"
RESTOCK_API_PORT="${RESTOCK_API_PORT:-8001}"
RESTOCK_WEB_PORT="${RESTOCK_WEB_PORT:-3000}"
export CORS_ORIGINS="${CORS_ORIGINS:+$CORS_ORIGINS,}http://localhost:$RESTOCK_WEB_PORT,http://127.0.0.1:$RESTOCK_WEB_PORT"
export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:$RESTOCK_API_PORT}"
"$ROOT_DIR/.venv/bin/python" - "$RESTOCK_API_PORT" "$RESTOCK_WEB_PORT" <<'PY'
import socket,sys
for port in sys.argv[1:]:
    with socket.socket() as s:
        try: s.bind(('127.0.0.1',int(port)))
        except OSError:sys.exit(f'Port {port} is occupied. Set RESTOCK_API_PORT / RESTOCK_WEB_PORT to unused ports.')
PY
(cd backend && "$ROOT_DIR/.venv/bin/python" scripts/seed.py && exec "$ROOT_DIR/.venv/bin/python" -m uvicorn app.main:app --host 127.0.0.1 --port "$RESTOCK_API_PORT") &
BACKEND_PID=$!
(cd frontend && exec npm run dev -- --port "$RESTOCK_WEB_PORT") &
FRONTEND_PID=$!
trap 'kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true' EXIT INT TERM
wait
