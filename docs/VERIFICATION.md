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

Configured gemini-3.5-flash-lite after inspecting the user-provided per-model quotas. Real PDF extraction passed twice. The second request used the actual FastAPI analyze endpoint through TestClient with an isolated temporary SQLite database: HTTP 200, status extracted, source live_ai, ai_available true, grand total 2,840,000 paise. Deterministic evaluation returned eligible / score 100 / no failed gates; 30-day offer returned principal 2,840,000, interest 42,016, total 2,882,016 paise. Main demo records were untouched by this successful test. Backend health passed after restarting with this model. Live voice/narrative generation and audio quality remain outside this validation.
