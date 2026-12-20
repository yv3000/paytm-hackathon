# Decisions
- Local SQLite prototype with no authentication; all identities, lending, payments and settlement data are synthetic.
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
- Added three separate demo login portals with tab-local sessions and visible synthetic credentials. This is client-side demo access, explicitly not production auth/API authorization. Existing role-specific dashboards are preserved, and the unrestricted role-switch buttons are replaced with sign-out/login.
- Lender sees shared audit activity on five-second polling; merchant/distributor labels are stored through the request's demo actor context. This header is not a security identity.
