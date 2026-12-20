# NVIDIA Nemotron advisory integration

NVIDIA Nemotron 3.5 Decision 8B is connected through its dedicated POST https://integrate.api.nvidia.com/v1/systemone endpoint. This is a typed decision API, not a chat-completion or invoice-vision replacement. Gemini continues to handle invoice extraction and language explanations.

The backend sends the invoice amount, extraction confidence, uncertainty notes and deterministic findings, excluding names, GSTINs and uploaded files. The `needs_review` question uses type `noul`. Pydantic validates the returned probability is a finite numeric value in [0,1]. At >=0.8 the UI suggests extra human review; <=0.2 means no additional flag; intermediate values indicate uncertainty. These thresholds are illustrative and uncalibrated. No result changes credit eligibility, lender decisions, consent, disbursement or repayment.

The authenticated POST `/api/invoices/{id}/nemotron-review` endpoint checks merchant/distributor invoice ownership, runs a non-persisting deterministic assessment, calls NVIDIA with a 20-second deadline and appends an advisory audit event. Buttons appear in merchant invoice findings and lender request cards. Missing key, timeout, schema failure, quota failure and provider errors display unavailable; none imply approval.

Credentials live only in ignored root `.env` (mode 0600). Set NVIDIA_API_KEY and optionally NVIDIA_MODEL. The model default is nvidia/nemotron-3.5-decision-8b. Restart the backend after changing credentials. No extra Python dependency is needed; this uses httpx.

Live validation: NVIDIA returned HTTP 400 with provider detail `DEGRADED function cannot be invoked`. This is a hosted-service availability failure. Successful live inference is not claimed. Retry the UI button when NVIDIA restores the endpoint. Gemini and the deterministic lending workflow remain independent.

Official API schema: https://build.nvidia.com/nvidia/nemotron-3.5-decision-8b/apireference

Verification: 53 backend tests passed (one dependency deprecation warning); full application/lender-approval/payment/repayment smoke passed; production Next build and TypeScript passed. New tests cover valid probability thresholds, invalid probabilities, missing key, timeout, redacted provider failure, authentication and unchanged loan/invoice state. Runtime OpenAPI exposes the new endpoint and lender login returns HTTP 200. Live provider inference remains unavailable as stated above.
