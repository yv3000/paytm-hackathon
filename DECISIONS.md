# Decisions
- Local SQLite prototype with demo-only authentication; all identities, lending, payments and settlement data are synthetic and role-level rather than tenant-isolated.
- Python 3.12 is used because the default Python is 3.15; dependency compatibility is better on 3.12.
- Demo date defaults to 2026-12-20. Offer time uses that date plus elapsed wall time since process start; expiry therefore works in a live demo.
- No Gemini key is present initially. Real AI gate will be skipped unless a key becomes available. Manual and pre-extracted inputs are explicitly labelled.
- Integer paise are used for money. Settlement averages use integer floor division; interest uses Decimal half-up.
- Gates assess requested full invoice affordability before a partial credit limit; this preserves the specified low-settlement rejection scenario.
- No new agent delegation is used.

- Collections are capped at 10% of that simulated day’s settlement as well as the explicitly authorised maximum. Shortfall carries forward. Three cumulative missed days freeze future credit; collections can continue.

- Motion transitive dependency ranges resolved to incompatible releases; pinned motion-dom and motion-utils to 12.12.1 matching framer-motion.
- E and F use distinct invoice identities so scenario testing does not accidentally trigger A’s duplicate gate. B retains A’s identity.
- Simulator quotes are illustrative; a refreshed offer applies the selected tenure to the full eligible principal, as prescribed by the offer formula.
- Final UI uses labelled rupee fields for manual entry, keeping paise/JSON implementation details out of the merchant flow.
- Main merchant settlements have a modest zero-sum 10-day pattern; 10 residual paise are allocated to the last day of each 30-day block. Monthly total is exactly ₹12,40,000 and the floored daily average remains 4,133,333 paise.
- Demo reset retains audit history while regenerating deterministic business data. It is available only as an explicitly labelled synthetic-demo control.
- Backend requirements include the full installed dependency freeze for reproducibility.
- Local port 8000 is occupied by a pre-existing service. The running demo uses backend 8001 and frontend 3000; defaults remain 8000/3000. Launcher now checks for port conflicts instead of binding a wildcard socket that can hide the existing service.
- Browser validation uses an already-installed Chromium executable because downloading the pinned older Playwright browser stalled. Test config accepts an optional PLAYWRIGHT_CHROMIUM_EXECUTABLE override.

- Configured Gemini model unavailable; selected listed model models/gemini-omni-flash-preview.

- User-provided Gemini credential stored only in ignored backend environment, never committed. The configured 2.5 model was unavailable at generation time; the listed omni Flash preview reached the provider but reported zero free-tier quota. A listed latest alias also returned a provider error. Local model configuration retains gemini-omni-flash-preview; no billing or quota settings were changed.
- Gemini SDK 1.16.1 rejects additionalProperties and dictionary schemas. The wire schema now enumerates all confidence fields and omits unsupported additionalProperties; strict local Pydantic validation still rejects extra extraction fields and missing confidence fields.

- Superseding the previous local Omni configuration: use gemini-3.5-flash-lite, which the user’s rate-limit table shows has 15 RPM / 250K TPM / 500 RPD available. Gemini 3.6 Flash returned 504 DEADLINE_EXCEEDED under the 20-second deadline; Flash Lite passed real PDF extraction twice. Billing remains unchanged. Code default remains the prompt-specified gemini-2.5-flash; local .env explicitly selects the verified model.

## Demo polish decisions
- Merchant and distributor display profiles are centralized in `profiles.py`; historical aggregates live in `views.py`, keeping seeded facts deterministic and legacy API route shapes intact.
- `SEED_VERSION=2` adds realistic invoices, loans, assessments and audit events. Reset clears business tables and reseeds while the append-only audit table retains history.
- The unknown-distributor sample remains unassigned (`distributor_id=None`) and is excluded from assigned distributor counts; all other sample stories keep their prescribed merchant identities and gates.
- AI narrative output remains an assistive rephrasing: the UI shows the generated wording and, when live AI is active, a separate “Audited wording” reference. Currency-marked figures are rendered with Indian grouping, numeric grounding normalizes commas, and offline templates always double-check amounts exactly.
- Browser verification treats offline fallback as the default suite so tests are deterministic without quota; live Gemini extraction and Hindi narration are verified separately through the real UI. The reset shell helper calls the synthetic reset endpoint and works from the terminal.
- Added three separate demo login portals with visible synthetic credentials. Existing role-specific dashboards are preserved, and unrestricted role-switch buttons were replaced with sign-out/login.
- Lender sees shared audit activity on five-second polling; merchant/distributor labels are stored through the request's demo actor context. This header is not a security identity.

## Demo sessions and approval workflow decisions
- Demo login was upgraded from client-side gating to seeded backend accounts with PBKDF2-SHA256 password hashes, random bearer tokens stored only as SHA-256 hashes in `auth_sessions`, 12-hour expiry, logout revocation and `require_account`/`require_role` guards. Visible credentials and seeded accounts keep it explicitly demo-only.
- Sessions and accounts survive `demo/reset` so resetting synthetic business data does not log the presenter out; account FKs are nulled before clearing business tables to satisfy SQLite foreign keys. `SEED_VERSION=3` repairs/links the three accounts.
- Authorization is intentionally role-level, not tenant-scoped: any signed-in merchant session may submit/accept for the selected synthetic merchant, and any lender session may decide. This preserves the existing merchant/distributor selectors and demo scenarios. Legacy financing endpoints retain their original contract to avoid breaking established clients/tests; docs flag this as non-production.
- Financing approval is a strict prerequisite for acceptance. A `FinancingApplication` binds one offer (`unique(offer_id)`), uses `pending_lender`/`approved`/`rejected`/`accepted`, and the offer status mirrors `pending_approval`/`approved`/`rejected`/`accepted`. New offers are blocked while a request is pending or approved. Approval rechecks eligibility, extends offer expiry by 30 minutes, and records the lender name, note and timestamp for display.
- The accept endpoint returns explicit errors (`APPROVAL_REQUIRED`, `APPROVAL_PENDING`, `APPLICATION_REJECTED`) instead of silently accepting. Decisions are idempotent for the same outcome and conflict on a late opposite decision. The UI shows the request form on the offer, tracks requests in a dedicated merchant screen, unlocks consent/accept only for approved requests, and exposes lender Approval queue and Activity screens.
- Distributor updates are append-only `distributor.update` audit events (dispatch, delivery, payment follow-up) with a short note; the distributor dashboard returns the latest updates for that distributor and the lender Activity feed polls every five seconds. The UI uses an inline form/card beside recent invoices, with responsive styling.
- Activity descriptions are generated in backend `workflow.describe_event` so browser views show plain language and actor pills rather than raw event types or enum values. The top-bar identity and sign-out live on every workspace; sign-out clears tab-local storage and revokes the server session.
- Browser tests now explicitly authenticate per role and cover the full merchant request → lender approve → merchant accept → payment → seven collections path, lender live polling without reload, distributor updates, failed login/logout and mobile responsive flow. Deterministic offline fallback for upload and Hindi caption UI are mocked in E2E while backend tests cover template fallbacks, avoiding extra live Gemini quota spend.
- Nemotron Decision is used for additional-review triage, with Gemini retained for extraction/narration. Its model-estimated review probability has illustrative thresholds 0.2/0.8 and never approves credit, accepts consent or initiates payment. Provider failure leaves explicit unavailable status and the existing human/deterministic workflow intact.
- User-provided NVIDIA credential is stored only in ignored .env with 0600 permissions. Live hosted endpoint reports DEGRADED; no successful NVIDIA inference is claimed. Integration reference and verification are in docs/NVIDIA_INTEGRATION.md.
