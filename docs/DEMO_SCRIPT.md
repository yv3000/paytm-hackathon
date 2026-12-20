# Three-minute demo

Start both servers. Use separate browser tabs for the merchant, distributor and lender portals if you want live polling. Reset the synthetic demo before starting; reset keeps audit history and active sign-ins. The verified local configuration uses Gemini Flash Lite; pre-test quota before relying on live extraction.

**0:00–0:20 — Sign in and the merchant's moment.** Open `/login/merchant`; point out visible synthetic credentials and click **Fill demo credentials → Sign in**. Merchant Overview shows Shree Medical & General Store, Kandivali, synthetic settlement history and completed restocks. “A ₹28,400 distributor invoice arrives. Credit should appear at that moment.”

**0:20–0:50 — Invoice intelligence.** **Check my invoice** → upload `demo/invoices/A.pdf`. With a working key this is live extraction; without one, explain “AI unavailable” and load pre-extracted sample A (NOT live AI). Inspect arithmetic, distributor allowlist and confidence. AI extracts; deterministic rules decide.

**0:50–1:25 — Offer and financing request.** **Review my offer**: ₹28,400 principal, 30-day interest ₹420.16, total ₹28,820.16, daily ₹960.67, final ₹960.73. Show the score breakdown and 45-day calculator. Notice there is no accept button yet. Enter purpose/note → **Submit financing request**. **Financing requests** shows *Awaiting lender review*.

**1:25–1:55 — Lender review and live activity.** Sign out → `/login/lender`. Portfolio shows pending approvals and **Merchant & distributor activity** (refreshes every five seconds). Open **Approval queue**: invoice total, payable, installment, purpose and merchant note. Add a lender note → **Approve request** (optionally demonstrate declining another request with a note). The request becomes approved; Activity records the decision with the lender actor.

**1:55–2:25 — Consent and acceptance.** Sign out → sign in as merchant → **Financing requests** → **Review approved offer**. Select Hindi → **Explain my offer**; captions remain if no OS voice is installed. Check explicit consent → **Accept simulated offer**. **Simulate distributor payment** shows money going to the distributor, not the merchant. Advance **7 days** and inspect seven collections and declining outstanding. Lower a settlement or authorised cap to show a partial collection; three missed days freeze future credit.

**2:25–3:00 — Distributor update and operational story.** Sign out → `/login/distributor`: recent invoices, receivables and payments. Enter a dispatch/delivery/payment follow-up note → **Send update to lender**; it appears under **Updates shared with lender**. Sign back in as lender → **Activity** shows the distributor update; **Assessments**, **Fraud alerts** and **Repayment collections** show score distribution, flagged invoices and collections. Finish on the explicit unofficial/simulated banner.

**Supplementary scenarios.** Load B for a duplicate after A, C for an arithmetic mismatch, D for an unknown distributor, E for low settlements, F for a first-time merchant's partial ₹15,000 offer with ₹13,400 co-payment. A–F pre-extracted samples are deterministic and explicitly not live AI. Reset before repeating A. No real approvals, payment rails or regulatory compliance are claimed.
