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
(cd frontend && npm run typecheck && npm run build)
# With both local servers running:
(cd frontend && PLAYWRIGHT_CHROMIUM_EXECUTABLE="$HOME/Library/Caches/ms-playwright/chromium-1259/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing" RESTOCK_API_URL=http://localhost:8001 npx playwright test)
```

Backend tests use a separate temporary SQLite database. The browser test intentionally resets the local synthetic demo. Seed twice to verify idempotence: both calls print identical row counts. Reset preserves the append-only audit history. Reset a running demo from the terminal with `RESTOCK_API_PORT=8001 ./scripts/demo-reset.sh` (or set `RESTOCK_API_URL`).

## Try the demo

1. Open `/login/merchant` and use **Fill demo credentials** → **Sign in**. Merchant Overview shows Shree Medical & General Store (merchant 01). Select another synthetic merchant in Invoice intelligence if you want to explore their history.
2. **Check my invoice** → upload `demo/invoices/A.pdf` (or A.png). With a configured Gemini key this requests live extraction. Without a key or if AI is unavailable, select scenario A under **Try a restock story** and use **Load pre-extracted sample (NOT live AI)**. Inspect arithmetic, distributor allowlist and confidence.
3. **Review my offer** shows ₹28,400 principal, 30-day interest ₹420.16, total ₹28,820.16, daily ₹960.67 and final ₹960.73. Compare 45 days in the illustrative calculator. There is no accept button yet: enter a purpose/optional note and **Submit financing request**.
4. **Financing requests** shows the request as *Awaiting lender review*. Sign out, then open `/login/lender` and sign in. **Portfolio** shows pending approvals plus **Merchant & distributor activity**; **Approval queue** shows the request with invoice checks. Add a lender note and approve (or decline). The request and activity update automatically every five seconds.
5. Sign out and sign in as merchant again → **Financing requests** → **Review approved offer**. Select Hindi, Marathi or English and click **Explain my offer**. Captions remain visible if browser speech is unavailable. Check explicit consent → **Accept simulated offer** → **Simulate distributor payment** → **7 days**. Inspect the seven installments and declining outstanding.
6. Load scenario B after A to see the duplicate gate. C is an arithmetic mismatch, D an unknown distributor and E a low-settlement merchant; F is a first-time merchant with a partial ₹15,000 offer and ₹13,400 co-payment. Pre-extracted samples exist for A–F; generated files exist for A–E. Reset before repeating A.
7. Distributor: sign out and open `/login/distributor`. Browse assigned invoices, receivables and payment history. **Share a dispatch or payment update** with a note; the event appears under **Updates shared with lender** and in the lender's Activity feed.
8. Lender: approve/decline requests, review **Activity**, **Assessments**, **Fraud alerts** and **Repayment collections**. Each signed-in account gets its own role navigation; use separate browser tabs for concurrent merchant, distributor and lender demos.

Use **Reset synthetic demo** (or `./scripts/demo-reset.sh`) for a fresh story. Reset preserves append-only audit history and demo accounts, so sign-in sessions stay valid. No co-payment is collected in this prototype.

See [architecture](docs/ARCHITECTURE.md), [three-minute script](docs/DEMO_SCRIPT.md), [limitations](docs/KNOWN_LIMITATIONS.md), [progress and gate evidence](PROGRESS.md), and [decisions](DECISIONS.md).

## Deployment

Local operation is primary. For a private hosted demonstration, a persistent Python web service can run `uvicorn app.main:app --host 0.0.0.0 --port $PORT` from `backend/`; install requirements and seed first. SQLite needs a persistent disk, and `demo_accounts`/`auth_sessions` survive reset. Host the Next frontend separately with `NEXT_PUBLIC_API_URL` set before build. Update CORS to the exact frontend origin. HTTPS, real identity/provider integration, rate limiting, secret management and restriction of demo/reset endpoints are prerequisites to exposing this beyond a private demo. No deployment has been performed. Production requires a regulated lending partner and legal review.

## Separate demo accounts and approval workflow

Each portal uses password `Restock@123`: `/login/merchant` (`merchant@restock.demo`), `/login/distributor` (`distributor@restock.demo`), `/login/lender` (`lender@restock.demo`). Credentials are visible on each demo login page. Use separate browser tabs for concurrent demos.

Sign-in creates a server-side session: the password is checked against a PBKDF2 hash, the random bearer token is kept only in that tab's `sessionStorage`, and only its SHA-256 hash is stored with a 12-hour expiry. Signing out revokes the session. `/api/auth/me`, `/api/applications`, `/api/lender/activity`, `/api/distributor/updates` and lender decisions enforce the signed-in role with `401`/`403`. This remains a demo identity model: seeded accounts and visible credentials are not production identity proof, legacy financing routes keep their original demo contract, and there is no MFA, password reset or rate limiting. Do not expose the demo publicly.

Each account opens its role-specific navigation/dashboard. A financing request moves through **Awaiting lender review → Approved/Declined → Accepted**. Acceptance is blocked by the API until a lender has approved the request, and approval refreshes the offer expiry. Only a signed-in merchant can submit a request/accept in the UI; only a signed-in lender can decide it; distributors share dispatch, delivery or payment-follow-up updates. These are role-level demo workspaces: merchant/distributor selectors and seeded scenarios intentionally remain unscoped for demos.

Lender activity refreshes every five seconds from the shared append-only audit events, including invoice creation, assessments, offers, financing requests, decisions, loan acceptance, distributor updates/payments and collections. Actor labels come from the authenticated demo session (with the legacy demo header as fallback for old routes). No real lending decisions or approvals are performed by logging in.
