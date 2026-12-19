# Three-minute demo

Start both servers, no other active demo tabs. Reset synthetic data. If a Gemini key is configured, pre-test its quota and access; live extraction is unverified in the current environment.

**0:00–0:25 — The moment.** Merchant overview: Shree Medical & General Store, Kandivali. “A ₹28,400 distributor invoice arrives. Shelves need restocking, but cash is tied up. Credit should appear at that moment.” Point to the synthetic settlement history and completed simulated restocks.

**0:25–0:55 — Invoice intelligence.** Check my invoice → upload `demo/invoices/A.pdf`. With a valid key this requests Gemini extraction. Without one, explicitly explain “AI unavailable” and load pre-extracted sample A (NOT live AI). Inspect arithmetic, distributor allowlist and confidence. AI extracts; the deterministic rules decide.

**0:55–1:30 — Understand, then consent.** Review my offer: principal ₹28,400, 30-day interest ₹420.16, total ₹28,820.16, daily ₹960.67 and final ₹960.73. Show score components and 45-day calculator. Return to 30 days and refresh the offer if needed. Select Hindi → Explain my offer. If no system voice exists, point to Devanagari captions and the visible voice-unavailable message. Check explicit consent, then accept.

**1:30–2:05 — Direct distributor payment and repayment.** Simulate distributor payment. Explain money goes to the distributor, not merchant. Advance seven days. Inspect seven collected installments and declining outstanding. For a partial collection, lower settlement or authorised cap. Three missed days freeze future credit.

**2:05–2:30 — Explainable rejection.** Invoice intelligence → sample B (or B.pdf with live AI). DUPLICATE_INVOICE is the first gate; overlapping active exposure is also recorded. Load C for arithmetic mismatch, D for unknown distributor, E for low settlement. E sample switches merchant automatically; when uploading E, choose merchant 02 first.

**2:30–3:00 — Operational views.** Switch top-bar role to Distributor: payment history and receivables. Switch to Lending partner: active/frozen exposure, collection totals and expandable assessment explanations. Finish on the explicit unofficial/simulated banner.

F is a supplementary sample: first-time merchant 03 qualifies only for ₹15,000; co-payment ₹13,400 is shown and not collected. Reset before repeating A. No real approvals, payment rails or regulatory compliance claims.
