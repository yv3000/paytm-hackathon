# Paytm Restock progress
- [x] Phase 1: Scaffold + pure money/risk/fraud engines
- [x] Phase 2: Database, seed, core API, audit
- [x] Phase 3: Invoice AI, validation, samples
- [x] Phase 4: Offer, consent, disbursement
- [x] Phase 5: Repayment engine
- [x] Phase 6: Frontend P0 + end-to-end
- [x] Phase 7: Soundbox, forecasting, dashboards
- [x] Phase 8: Polish, documentation, fresh setup

Gates are recorded below only after execution.

Phase 1 gate: pytest 13 passed.

Phase 2 gate: 16 tests passed; two seed outputs identical (20 merchants, 5 distributors, 1,800 settlements, 50 invoices). Main score and full limit asserted.

Phase 3 gate: 20 tests passed including mocked valid/invalid/injected output/timeout; generated 10 sample files. Real Gemini call skipped: no key.

Phase 4 gate: 23 tests passed; missing/false consent rejected, active loan blocked, duplicate acceptance and payment replayed safely. SQLite BEGIN IMMEDIATE serializes financial writes.

Phase 5 gate: 26 tests passed; exact completion, partial collections, stale day rejection, idempotent replay, overpayment cap, three-miss freeze.

Phase 6 gate: 28 tests passed; Next production build and tsc passed; in-process smoke A/B/E passed. Added expiration and first-time partial-offer checks.

Phase 7 gate: 32 tests passed; production build + tsc passed; smoke passed. Forecast arithmetic, all three fallback languages, portfolio/distributor totals verified.

Phase 8 gate: clean-folder README installation in a new Python venv and node_modules passed: 32 pytest tests (1 non-failing deprecation warning), smoke A/B/E, production build, TypeScript, API health and frontend HTTP startup. Two Playwright browser tests passed (7.8s), desktop/mobile screenshots inspected; no mobile document overflow. Generated PDF/PNG files regenerated twice with identical hashes. git diff --check clean. Live Gemini remains skipped: no key.

Post-build API-key setup: backend-only .env configured (ignored by Git, mode 0600). Real Gemini request reached provider but returned 429 RESOURCE_EXHAUSTED with free-tier limit 0. Fixed SDK response-schema incompatibility and required per-field confidence; quota failures now return an explicit review/fallback reason without raw provider messages. Regression: 35 pytest tests passed (1 warning), smoke A/B/E passed. Live extraction remains blocked by provider quota.

Live AI gate completed after model selection: user’s quota table showed Omni quota 0 but Flash Lite quota available. Gemini 3.6 Flash returned provider 504; gemini-3.5-flash-lite succeeded. Two live A.pdf extractions passed, including an isolated TestClient pipeline: source=live_ai, total=2,840,000 paise, eligible score=100, 30-day interest=42,016 and total=2,882,016. Backend restarted with Flash Lite. Main demo database was not reset or changed by the successful isolated test.

Post-polish gate (2026-12-20):
- Seeded profiles, realistic distributor/lender histories and `SEED_VERSION=2` complete.
- Backend: 39 pytest tests passed (1 non-failing Starlette warning); `scripts/smoke_e2e.py` passed; portfolio and receivable invariants covered.
- Frontend: `npx tsc --noEmit` passed; `NEXT_PUBLIC_API_URL=http://localhost:8001 npm run build` passed; 4 Playwright tests passed in 8.2s against the production build (desktop lifecycle/roles/history/duplicate/insights, mobile layout/overflow/upload preview/offline fallback, C/D/E/F plain-language scenarios and partial offer, role/screen persistence).
- Visual review: regenerated 1440px and 390px screenshots inspected; sticky-header overlap eliminated, mobile navigation wraps into a compact grid, compact distributor tables and horizontal loan/repayment tables avoid page overflow. All-screen text audit found no raw enum codes, raw ISO dates, ungrouped rupee values, `undefined`, `NaN` or `[object Object]`; no page-level JavaScript errors.
- Live AI: real `demo/invoices/A.pdf` uploaded through the UI returned Live AI extraction, eligible score 100 and expected ₹28,400.00 total. Hindi “Explain my offer” returned AI-assisted wording; both generated text and the visible audited wording preserve Indian-formatted amounts. Offline template captions now use Indian grouping too.
- Reset helper: `RESTOCK_API_PORT=8001 ./scripts/demo-reset.sh` verified.
- Final working demo servers: backend `:8001` with the configured Flash Lite key, production frontend `:3000`.

Demo login update: separate merchant/distributor/lender portals, visible demo credentials, tab-local session gating and sign out; role-specific dashboards preserved. Lender sees shared audit activity with actor labels and automatic refresh. Verification: 40 backend tests passed, production build and TypeScript passed; three browser login/dashboard/logout checks passed. Access is explicitly demo-only, not server-enforced authentication. Existing role-switch lifecycle browser tests predate the new login flow; targeted login tests were added.
