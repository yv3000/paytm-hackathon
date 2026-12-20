# Paytm Restock presentation guide

## Verified implementation

| Layer | Technology | Role |
|---|---|---|
| Frontend | Next.js 15.5.9, React 19.1, TypeScript 5.8 | Role dashboards and interactive forms |
| UI | Tailwind CSS 4, custom CSS, Lucide React | Layout, visual styling and icons |
| Visuals | Recharts 2.15, Framer Motion 12 | Charts and animation |
| API | Python 3.12, FastAPI 0.115, Uvicorn | REST endpoints and file upload |
| Validation | Pydantic 2.11 | Typed request and extracted invoice validation |
| Database | SQLite with SQLAlchemy 2 | Demo accounts, invoices, loans, budgets and inventory |
| AI | Google Gemini via google-genai SDK | Structured invoice extraction and assisted explanations |
| Demo invoices | Exact-file sample lookup | Clearly labelled pre-extracted data for six supplied PDFs |
| Forecasting | Seven-day mean sales and inventory arithmetic | Product reorder estimates, supplier lead time and buffers |
| Authentication | Server-side opaque bearer sessions | Session token digest stored in database, 12-hour expiry |
| Password storage | Salted PBKDF2-HMAC-SHA256 | Demo password verification |
| Audit | Append-only database events with linked hashes | Trace workflow actions |
| Frontend hosting | Vercel | Primary live web app |
| Backend hosting | Render free Python web service | API process |
| Additional hosting configuration | Firebase Hosting | Static frontend export configuration |
| Automation | GitHub Actions scheduled health check | Ping Render every ten minutes, with manual dispatch |
| Tests | pytest, FastAPI TestClient, Playwright | API checks and browser flows |
| Invoice files | ReportLab | Generated demonstration PDFs |

Gemini's deployment config names gemini-3.5-flash-lite. The extraction code can select an available Flash model if the configured model is unavailable. Avoid promising one exact running model without checking the provider response.

SQLite is the current database. Firebase is configured for frontend hosting. Firestore and Firebase Authentication are not implemented. Nemotron was removed following repeated HTTP 400 responses. The six supplied invoices use pre-extracted demo data and do not demonstrate a fresh Gemini extraction.

## Architecture explanation

The browser renders the Next.js application and sends REST requests to FastAPI on Render. FastAPI validates requests, applies role and workflow checks, reads or updates SQLite through SQLAlchemy, and calls Gemini for general invoice extraction. Money is stored as integer paise. The inventory planner uses recorded daily sales. Peer funding and repayment move demo balances between the two merchants.

## Five-minute presentation

### 0:00–0:35 — Start with a merchant

“Imagine ek local pharmacy. Shelves par stock kam ho raha hai, distributor ka invoice aa gaya hai, aur merchant ko decide karna hai ki kitna restock kare aur cash kaise manage kare. Humne Paytm Restock banaya hai, jo stock planning, invoice understanding aur financing review ko ek connected workflow mein laata hai.”

### 0:35–1:00 — Explain the audience and theme

“Our primary users are merchants, distributors and lending partners. We selected the Credit theme because our central use case is short-term inventory financing around distributor invoices.”

### 1:00–1:40 — Show inventory

Open Merchant → Restock insights.

“Yahan product-wise stock, recent daily sales aur supplier lead time hai. System days of stock aur reorder quantity calculate karta hai. Main stock ya sales edit karun toh forecast update hota hai. Restock plan cash reserve karta hai, aur demo receipt stock aur cash balance update karti hai.”

Describe this as a transparent statistical forecast. Keep trained AI forecasting as a future direction.

### 1:40–2:25 — Show invoice and financing

Open Invoice intelligence and upload one supplied PDF.

“For this reliable demonstration we use a labelled pre-extracted sample. For general uploads, Gemini extracts structured fields. Totals and eligibility rules are checked separately. Merchant terms review karta hai, phir request lending partner ko jaati hai.”

Open the lender workspace and show the request if one has actually been submitted. Do not promise automatic approval or a real disbursement.

### 2:25–3:05 — Show peer lending

“Merchant apne available demo budget se doosre merchant ko offer bana sakta hai. Amount, annual interest aur tenure visible hain. Borrower terms accept karta hai, lender review karta hai, aur simulated funding dono accounts mein reflect hoti hai.”

Example ₹10,000 at 12% annual interest for 30 days gives approximately ₹98.63 simple interest.

### 3:05–3:35 — Show business growth

“Business services mein transaction history ke basis par service discovery hai. Gold aur SIP planning mein merchant amount choose aur save kar sakta hai. Operating reserve aur existing commitments ke baad available cash dikhta hai. These are planning workflows with simulated funds.”

### 3:35–4:10 — Explain AI and architecture

“Frontend Next.js, React aur TypeScript mein hai. Backend Python FastAPI hai. Gemini unstructured invoices ko structured data mein convert karne ke liye integrated hai. Database currently SQLite with SQLAlchemy hai. Vercel frontend aur Render backend host karte hain.”

### 4:10–4:45 — Pilot and why Paytm

“Paytm's merchant reach and potential access to consented payment information make this a relevant distribution and partner opportunity. Our proposed pilot is 30 merchants, two distributors and one prospective lending partner over 45 days. Our proposed primary target is a 50% reduction in time needed to prepare a complete financing request, measured against a baseline.”

These counts and targets are proposed assumptions. They are not traction.

### 4:45–5:00 — Close

“Paytm Restock helps a merchant answer three questions. Kya restock karna hai, usko finance kaise karna hai, aur remaining cash ko kaise plan karna hai. Today we have a working simulated workflow. Our next step is a partner-led pilot using consented operational data.”

## Questions to prepare for

- Where is AI used? General invoice document extraction and assisted explanations. The stock forecast and eligibility checks use explicit calculations.
- Does every PDF use live AI? General documents go through Gemini. The supplied six-file pack uses labelled pre-extracted samples.
- Is the loan real? Funding, repayment and investment plans are simulations.
- Is Firebase the database? The current database is SQLite. Firebase Hosting configuration exists for a static frontend.
- Why integer paise? It avoids floating-point rounding in money calculations.
- Does the health check guarantee uptime? No. GitHub schedules can be delayed, and provider or model errors need separate diagnosis.
- What is the production gap? Persistent database hosting, complete production authorization review, partner integrations and real-data validation are still required.
- Is demo data durable on Render? The current local SQLite file is on ephemeral hosting and can reset on restart or redeployment.
- Is there a signed Paytm partnership? No. This is an unofficial hackathon prototype.

## Demo preparation

Use separate browser sessions for merchant, second merchant and lender. Open the website shortly before presenting and verify login. Use a fresh invoice number. Repeated uploads can trigger duplicate checks, and an active loan can prevent a second financing request. Keep the slides available if an external AI provider fails.

## Health-check operations

The workflow is .github/workflows/render-health.yml. It checks /health at minutes 7, 17, 27, 37, 47 and 57 each hour, verifies the response and retries temporary failures. It is hosted by GitHub Actions and targets Render. A native Render Cron Job was not provisioned. The schedule mitigates idle startup delays but does not fix every timeout.

References
- https://render.com/docs/free
- https://render.com/docs/cronjobs
