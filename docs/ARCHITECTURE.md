# Architecture

Next.js App Router → FastAPI → SQLAlchemy/SQLite. Gemini is called only from Python. Invoice files are sent to Gemini for extraction but are not saved; successful extraction retains structured data and the file SHA-256. Max upload 5 MB; PDF, PNG and JPEG magic bytes are required. No real financial integration exists.

## Data and state

Merchant, Distributor, Invoice, InvoiceItem, Settlement, RiskAssessment, CreditOffer, Consent, Loan, Disbursement, Repayment, Operation, AuditEvent, DemoAccount, AuthSession and FinancingApplication are persisted. Structured assessment breakdowns and offer money fields use JSON payloads within their relational records. Money values in these payloads are integers, not JSON floats. No production migration framework is included.

Invoice states: uploaded → verified/review/blocked → financed → paid. The last state indicates full repayment, not distributor receipt; the Disbursement table records distributor payment independently. Uploading does not create an offer. Acceptance creates a loan only after consent and a fresh eligibility check. A separate explicit action simulates distributor payment; collection requires that payment.

The demo date is 2026-12-20. Offer time adds monotonic process elapsed time, so 15-minute expiry works within a running demo. Restarting resets elapsed time (a documented prototype limitation). Repayment day indexes are relative to the loan. Simulated settlement inputs are recorded through collections and do not rewrite historical settlement data.

## Demo sessions and financing requests

Three seeded `DemoAccount` rows represent merchant, distributor and lender identities. Passwords are PBKDF2-SHA256 hashes (120,000 iterations, random salt); login returns a random bearer token whose SHA-256 hash is stored in `AuthSession` with a 12-hour expiry. The browser keeps only the token in tab-local `sessionStorage`; logout revokes the session. `require_account`/`require_role` guard `/api/auth/me`, `/api/applications`, lender decisions, distributor updates and `/api/lender/activity`. This is demo authentication, not production identity proof: credentials are visible, roles do not scope legacy merchant/distributor records, and legacy financing endpoints retain their original contract.

A `FinancingApplication` links one `CreditOffer` to its invoice, merchant and distributor, with status `pending_lender → approved/rejected → accepted`. Submitting requires the offer be in `offered` state, extends no expiry, and moves the offer to `pending_approval`; the accept endpoint rejects `offered` with `APPROVAL_REQUIRED`, `pending_approval` with `APPROVAL_PENDING` and rejected requests with `APPLICATION_REJECTED`. Only a lender bearer session may decide a pending request. Approval rechecks eligibility, sets the offer to `approved`, extends its expiry by 30 minutes, and stores lender name/note/time. The merchant then accepts with explicit consent and fresh eligibility check; acceptance marks the application `accepted`. Decisions are idempotent for the same outcome and conflict on a late opposite decision. New offers are blocked while an application for the invoice is pending or approved.

`DistributorUpdate` requests append `distributor.update` audit events for dispatch, delivery or payment follow-up notes. `distributor_dashboard` returns that distributor's latest updates; `lender_activity` describes the latest shared events in plain language with role labels. The lender workspace polls applications and activity every five seconds.

## Money

Interest = ROUND_HALF_UP(principal_paise × 0.18 × tenure / 365). Decimal exists only in money helpers. Daily = total // tenure; final = total − daily × (tenure−1). Supported tenures: 30, 45. Average settlements use integer floor division. UI currency formatting is display-only; submitted amounts are parsed from decimal strings into integer paise.

For ₹28,400 / 30 days: interest 42,016 paise, total 2,882,016, daily 96,067, final 96,073. At 45 days: 63,025 / 2,903,025 / 64,511 / 64,541. Tests verify exact sums across multiple principal values.

## Risk and fraud

All last-90 daily settlements, including zeros, participate. Seeded history includes each calendar day. CV = population standard deviation / mean. Components:

- Cash flow (30): 30 × clamp((0.9−CV)/0.65, 0, 1).
- History (25): 25 × clamp((positive-day count / 90−0.5)/0.45, 0, 1).
- Affordability (20): 20 × clamp((0.1−burden)/0.07, 0, 1). Burden uses scheduled daily / (mean−existing obligations).
- Invoice integrity (15): max(0, 15−5×warnings). Warnings include uncertainty notes, confidence below 0.9, unusually large orders (over 3×₹28,400).
- Obligations (10): 10 with completed history, 6 without, 0 with overdue.

Score is rounded to two decimal places. ≥80 eligible, 60–79.99 review, below 60 not eligible. Gate precedence overrides score: DUPLICATE_INVOICE → INVALID_ARITHMETIC → UNVERIFIED_DISTRIBUTOR → EXISTING_OVERDUE → ACTIVE_LOAN_EXISTS → INSUFFICIENT_HISTORY → UNAFFORDABLE_REPAYMENT → LOW_EXTRACTION_CONFIDENCE. All findings are retained. Low confidence (<0.8) goes to review if it is the first failure. Other gates block.

Arithmetic checks quantity×price, line tax rounded half-up, subtotal, summed taxes and grand total exactly. Duplicate checks use SHA-256 of delimited GSTIN/invoice number/total/date and file hash; earlier uploaded records count as duplicates, even before financing. Distributor verification means membership in a synthetic allowlist only.

Limit = min(mean×30 / 5, ₹50,000, ₹50,000×score/100 floored to ₹100). No prior completed financing caps this at ₹15,000. Principal = min(invoice total, limit); remaining invoice amount is co-payment. Full invoice affordability is evaluated before the cap, intentionally preserving scenario E. Offer principal is not user-selectable; the live slider is a pure illustrative calculator and selected tenure can create a fresh full eligible offer.

## Transactions and audit

Financial writes use SQLite BEGIN IMMEDIATE to serialize checks and changes. Idempotency-Key and a unique Operation key persist the canonical request/result; reused keys with changed payloads fail. Unique loan invoice/offer, disbursement loan/key, and (loan_id, day_index) repayment constraints provide additional guards. Same-key retries return the stored response; stale day indexes cannot advance another day.

Audit writes occur within the same transaction. Each hash covers previous hash + canonical JSON containing timestamp, actor, event type and payload. SQLite triggers reject UPDATE and DELETE. Demo reset clears business tables while preserving audit history, demo accounts and auth sessions (account FK links are nulled before reseeding) and appends a reset event. This is local tamper-evidence, not protection against a database administrator altering schema or storage.

Collections = min(due including carry, outstanding, available settlement, authorised amount, floor(10% of settlement)). Zero collection counts as a missed day. Three cumulative misses freeze future financing. Existing collections can continue; completion sets outstanding to zero. Seeded overdue debt remains visible in the portfolio; seeded historic completed loans have no newly simulated collection rows.

## AI boundaries

Gemini multimodal output must pass a Pydantic response schema and server-side rupee conversion, then deterministic arithmetic/risk checks. Instructions embedded in invoices are untrusted. No tools or money actions are offered to the model. Invalid JSON, empty confidence, timeout or failed schema validation yields a review/fallback response, never financing.

Forecasts compute seeded unit sales, 7/28-day averages, days to stockout, reorder quantity, revenue at risk and cost. The ±20% band is illustrative. AI only writes a grounded narrative. Narratives are parsed with Pydantic and checked for numeric strings outside the supplied facts. Offer narration additionally requires every cost and tenure string to remain present. These checks do not establish semantic truth; audited offer facts remain displayed. Templates in English/Hindi/Marathi are labelled when Gemini is down. Browser speech is explanatory only; consent is a separate checkbox and API payload.

Structured-output integration reference: [Google Gemini structured output documentation](https://docs.cloud.google.com/gemini/platform/models/capabilities/control-generated-output).
