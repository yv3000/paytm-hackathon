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
