# Verification evidence

Validation date: 2026-12-19. Demo business date: 2026-12-20.

- Phase 1: 13 pytest tests passed, including both mandatory exact money vectors.
- Phase 2: 16 passed; seed called twice with identical counts; main score ≥80 and ₹50,000 limit asserted. Audit hash continuity and append-only SQL trigger tested.
- Phase 3: 20 passed; mocked Gemini valid output, invalid JSON, instruction-shaped extra output, timeout, no key, magic bytes and oversized uploads. A–E PDF/PNG files generated. Real Gemini call **skipped: no key**.
- Phase 4: 23 passed; missing/false consent, active exposure, same-key acceptance/payment replay, second payment rejected.
- Phase 5: 26 passed; exact 30-day completion, shortfall carry, caps, duplicate day protection, three-miss freeze.
- Phase 6: 28 passed; A/B/E smoke passed, first-time cap and expiry tested. Next production build and `npx tsc --noEmit` passed. Git tag `p0-complete` created.
- Phase 7: 32 passed; forecast arithmetic, three fallback languages, distributor and lender totals. Build/typecheck and smoke passed.
- Phase 8: two Playwright browser tests passed. Desktop 1440px and mobile 390px screenshots inspected. No page-level JavaScript errors during lifecycle test. Mobile tests assert no document horizontal overflow. Browser tests cover Hindi captions, consent-disabled acceptance, distributor payment, seven collections, roles, duplicate rejection, uploaded PDF fallback, and manual fields.

The fresh-folder verifier copies source without venv, node_modules, databases or build output, creates a new Python venv, installs locked requirements, seeds, generates files, runs pytest and smoke, runs `npm ci`, production build and TypeScript, then starts production frontend and API on isolated ports and checks HTTP 200. It terminates those isolated servers afterward. Reproduce with `.venv/bin/python scripts/verify_clean.py`.

Non-failing warnings: Starlette TestClient’s deprecated AnyIO alias; Node 26’s module.register deprecation; npm install-script notices; Recharts 2 deprecation. No live voice quality, real Gemini, external payment or hosted deployment claims are made.

Browser artifacts: [desktop](screenshots/desktop.png), [mobile](screenshots/mobile.png), [mobile invoice entry](screenshots/mobile-invoice.png).

Final clean-folder output: 32 passed, 1 warning in 1.70s; smoke PASS; production build PASS; tsc PASS; API and frontend startup PASS. Final browser run: 2 passed in 7.8s. Sample generation run twice produced identical hashes for all ten files.

## API-key follow-up

A real invoice request was attempted after configuring the key locally. Fixed a Gemini SDK schema-serialization failure that mocked generation had not covered. Added SDK schema compatibility, missing field confidence and redacted quota-error tests. Result: 35 tests passed, 1 warning in 1.41s; end-to-end smoke passed. The provider reported 429 RESOURCE_EXHAUSTED with free-tier quota limit 0; successful live extraction is not claimed. Environment file remains untracked with 0600 permissions.

## Successful live AI validation

Configured gemini-3.5-flash-lite after inspecting the user-provided per-model quotas. Real PDF extraction passed twice. The second request used the actual FastAPI analyze endpoint through TestClient with an isolated temporary SQLite database: HTTP 200, status extracted, source live_ai, ai_available true, grand total 2,840,000 paise. Deterministic evaluation returned eligible / score 100 / no failed gates; 30-day offer returned principal 2,840,000, interest 42,016, total 2,882,016 paise. Main demo records were untouched by that successful test. Backend health passed after restarting with this model. Live voice/narrative generation and audio quality remain outside this validation.

## Demo polish and production build verification (2026-12-20)

- Backend: 39 pytest tests passed (1 non-failing Starlette deprecation warning) in 3.39s; `scripts/smoke_e2e.py` passed. Added `test_portfolio_invariants.py` and updated baseline-delta/idempotency expectations for `SEED_VERSION=2`.
- Frontend: `npx tsc --noEmit` passed. `NEXT_PUBLIC_API_URL=http://localhost:8001 npm run build` compiled, linted/types checked and generated the production build successfully.
- Browser production suite: 4 Playwright tests passed in 8.2s against `next start` on port 3000 and an offline backend on port 8001 (for deterministic fallback): full merchant/distributor/lender lifecycle and persistence; mobile 390px overflow, upload preview and fallback; scenario C/D/E/F plain-language findings and partial offer; role/screen refresh persistence.
- Visual evidence: regenerated `docs/screenshots/after/` at 1440px and 390px. Reviewed overview, invoice result, offer, active restock, distributor invoices/dashboard and lender portfolio; page-level text audit found no raw enums, ISO dates, ungrouped rupee values, `undefined`, `NaN` or `[object Object]`, and no mobile document overflow or page errors.
- Live UI check: uploaded real `demo/invoices/A.pdf` through the production UI with the configured key. Result was `Live AI extraction`, eligible score 100, total ₹28,400.00. Opened the offer, selected Hindi and clicked “Explain my offer”; response was `ai_generated` and the UI showed both generated wording and audited wording with Indian-formatted amounts. Screenshots: `after-live-ai-1440.png`, `after-live-offer-hi-1440.png`. No raw provider errors or keys were logged.
- Reset helper: `RESTOCK_API_PORT=8001 ./scripts/demo-reset.sh` succeeded and preserved append-only audit history.
- Final runtime: backend on 127.0.0.1:8001 with the configured key (restarted after offline tests); production frontend on port 3000.

## Demo authentication and financing approval workflow (2026-12-20)

- Backend: `43 passed, 1 warning` in 6.57s (`../.venv/bin/python -m pytest -q`). Coverage includes demo login/me/logout and role guards, idempotent financing requests, lender approval/rejection, acceptance blocking before approval, reset preserving login and clearing applications, distributor updates and lender activity descriptions.
- Smoke: `scripts/smoke_e2e.py` PASS — A request → lender approval → consent → distributor payment → seven repayments; B duplicate blocked; E unaffordable blocked; distributor dispatch update reaches lender feed.
- Frontend: `npx tsc --noEmit` PASS; `NEXT_PUBLIC_API_URL=http://localhost:8001 npm run build` PASS (Next 15.5.9, static routes including three login portals). Final Playwright run: 8 passed in 18.8s on production server `:3000` with backend `:8001` and installed Chromium executable.
- Browser coverage: merchant/distributor/lender login, invalid password and logout; full merchant financing request → lender Approval queue approve with note → merchant approved offer → mocked Hindi caption UI → consent → accept → distributor payment → seven paid installments; distributor update visible in lender Activity with actor label; scenario C/D/E/F plain-language findings and partial offer without direct acceptance; 390px responsive login/upload fallback (route-mocked deterministic) and role portals; lender activity refresh without reload. AI upload/Hindi calls are mocked in browser tests to avoid consuming the limited live Gemini quota; backend template fallback and AI schema tests cover the deterministic paths.
- Visual/manual audit: regenerated `docs/screenshots/after/` at 1440px and 390px from a clean seed for each width. Checked login, offer request/approved states, merchant requests, lender queue/activity, distributor update/dashboard and mobile views; no page/console errors or horizontal overflow. Login labels expose exact `Email` and `Password` controls; approval status card has clean punctuation and no duplicate top-banner copy.
- Final runtime: backend `127.0.0.1:8001` and production frontend `:3000` running against a fresh seeded SQLite database. Reset helper keeps accounts/sessions and audit history by design; final verification database was freshly reseeded after screenshot capture.
