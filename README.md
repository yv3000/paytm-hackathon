# Paytm Restock

Unofficial hackathon prototype · Simulated · Synthetic data.

Invoice-triggered working capital for Indian merchants: upload → structured extraction → deterministic checks → explainable offer → explicit consent → simulated distributor payment → daily settlement repayments. No real Paytm, banking, bureau, GST verification or regulated lending integrations.

## Run locally on macOS

Prerequisites: Python 3.12, Node.js 22+ and npm. Tested with Python 3.12.13 and Node 26.15.1. Install prerequisites with `brew install python@3.12 node` if needed.

From this repository root:

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
cp .env.example .env
(cd backend && ../.venv/bin/python scripts/seed.py)
(cd backend && ../.venv/bin/python scripts/generate_invoices.py)
(cd frontend && npm ci)
./scripts/dev.sh
```

Open http://localhost:3000. Backend health: http://localhost:8000/health. Interactive API documentation: http://localhost:8000/docs. Ctrl-C stops both servers. The launcher runs the idempotent seed automatically. Ports 3000 and 8000 must be free. On this workspace 8000 is already used by another service; run `RESTOCK_API_PORT=8001 ./scripts/dev.sh` instead. The launcher sets the frontend public API URL automatically. Backend docs then use port 8001.

Optional live extraction: edit root `.env` to set `GEMINI_API_KEY`. Restart the backend. The key never goes to the browser. Code default model: `gemini-2.5-flash`; request deadline: 20 seconds. The verified local configuration uses `GEMINI_MODEL=gemini-3.5-flash-lite`, which passed live PDF extraction and offer evaluation. Set that model in root `.env` when reproducing the verified live path. Without a key, uploads show **AI unavailable**. Use manual entry or **Load pre-extracted sample (NOT live AI)**. A sample never claims to be live AI.

`NEXT_PUBLIC_API_URL` defaults to `http://localhost:8000`. For a different backend, create `frontend/.env.local` containing that public URL before building; Next does not read the root `.env`. All other environment variables belong in the root `.env`.

## Checks

```sh
(cd backend && ../.venv/bin/python -m pytest -q)
(cd backend && ../.venv/bin/python scripts/smoke_e2e.py)
(cd frontend && npm run build && npx tsc --noEmit)
# With both local servers running, and no Gemini key for the fallback test:
(cd frontend && npx playwright install chromium && npx playwright test)
# If using backend 8001:
(cd frontend && RESTOCK_API_URL=http://localhost:8001 npx playwright test)
```

Backend tests use a separate temporary SQLite database. The browser test intentionally resets the local synthetic demo. Seed twice to verify idempotence: both calls print identical row counts. Reset preserves the append-only audit history. Reset a running demo from the terminal with `RESTOCK_API_PORT=8001 ./scripts/demo-reset.sh` (or set `RESTOCK_API_URL`).

## Try the demo

1. Merchant → Invoice intelligence → upload `demo/invoices/A.pdf` (or A.png). Without Gemini, select scenario A and load the explicitly labelled pre-extracted sample.
2. Review invoice findings → Review my offer. Inspect costs and score. Switch 30/45 days in the calculator and create a refreshed offer to apply the selected tenure.
3. Select Hindi, Marathi or English → Explain my offer. Browser speech requires an installed matching voice. Captions always remain available; Marathi can visibly fall back to a Hindi voice.
4. Check the explicit consent box → Accept simulated offer → Simulate distributor payment → 7 days.
5. Upload B or load scenario B: the duplicate gate blocks financing. E tests low settlements; choose Synthetic Merchant 02 before uploading E. F uses first-time merchant 03 and produces a partial ₹15,000 offer with ₹13,400 co-payment.
6. Top-bar Demo role switches to Distributor or Lending partner. Distributor supports merchant selection, upload, manual invoice creation, receivables and payment history. Lender shows collections, exposure, score distribution and assessment findings.

Scenario files: A valid; B duplicate of A (finance A first); C incorrect total; D unknown distributor; E low settlement merchant. Use **Reset synthetic demo** (or `./scripts/demo-reset.sh`) for a fresh story. Pre-extracted samples exist for A–F; generated files for A–E. No co-payment is collected in this prototype.

See [architecture](docs/ARCHITECTURE.md), [three-minute script](docs/DEMO_SCRIPT.md), [limitations](docs/KNOWN_LIMITATIONS.md), [progress and gate evidence](PROGRESS.md), and [decisions](DECISIONS.md).

## Deployment

Local operation is primary. For a private hosted demonstration, a persistent Python web service can run `uvicorn app.main:app --host 0.0.0.0 --port $PORT` from `backend/`; install requirements and seed first. SQLite needs a persistent disk. Host the Next frontend separately with `NEXT_PUBLIC_API_URL` set before build. Update CORS to the exact frontend origin. HTTPS, authentication and restricted demo/reset access are prerequisites to exposing this beyond a private demo. No deployment has been performed. Production requires a regulated lending partner and legal review.

## Separate demo accounts

Each portal uses password `Restock@123`: `/login/merchant` (`merchant@restock.demo`), `/login/distributor` (`distributor@restock.demo`), `/login/lender` (`lender@restock.demo`). Use separate browser tabs for concurrent demos. Session access is deliberately client-side demo gating, not secure production authentication or API authorization. Credentials are visible on each demo login page.

Each account opens its role-specific navigation/dashboard. Lender activity refreshes every five seconds from the shared append-only audit events, including invoice creation, assessments, offers, loan acceptance, distributor payments and collections. Actor labels come from an explicitly untrusted demo header. No real lending decisions or approvals are performed by logging in.
