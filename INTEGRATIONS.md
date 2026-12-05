# Third-Party Integrations (`INTEGRATIONS.md`): CrisisSense

> [!IMPORTANT]
> **Service-Layer Rule:** Every external service **must** be wrapped inside `src/server/integrations/*.ts` and called **only from the backend**. The frontend must never import third-party SDKs or hold API keys.

---

## 1. Integration Matrix (Mapped to `PRD.md` & `API.md`)

| Category | Service | Status in CrisisSense | Backend Wrapper File |
|---|---|---|---|
| **AI Extraction & Agents** | Google Gemini API (`@google/genai`) | **Required (MVP)** | `src/server/integrations/gemini.ts` |
| **AI Resilience** | Internal Deterministic Fallback | **Required (MVP)** | `src/server/agents/fallback.ts` |
| **Bulk File Storage** | Supabase Storage (S3-compatible) | **Optional (V2)** | `src/server/integrations/storage.ts` |
| **Transactional Email** | Resend (or SMTP) | **Optional (Auth Reset / Magic Link)** | `src/server/integrations/email.ts` |
| **Geocoding / Map** | OpenStreetMap Nominatim + Leaflet | **Optional (Later — Verified Map)** | `src/server/integrations/geocoder.ts` |
| **Weather Corroboration** | Open-Meteo Past-3-Days API | **Active (V2 — Severity Grounding)** | `src/server/integrations/weather.ts` |
| **Payments** | Stripe / Razorpay | **Not Applicable (Non-goal in `PRD.md`)** | N/A *(Prototype has no billing)* |

---

## 2. Google Gemini API (Primary AI Triage & Multi-Agent Engine)

- **Why We Use It:** Strong multilingual comprehension across Hindi (Devanagari & transliterated), romanized Bengali, English, and code-mixed disaster text, with native `responseSchema` structured JSON enforcement.
- **Required Env Variables:** `GEMINI_API_KEY`, `GEMINI_MODEL_PRIMARY` (`gemini-2.5-flash`), `GEMINI_MODEL_AUDITOR` (`gemini-2.5-flash`), `AI_TIMEOUT_MS` (`8000`).
- **SDK / Package:** `@google/genai`
- **Setup Steps:**
  1. Generate an API key in Google AI Studio.
  2. Set `GEMINI_API_KEY` in `.env` (local) and Vercel Server Environment Variables (prod).
  3. Never prefix with `NEXT_PUBLIC_`.
- **Backend Wrapper (`src/server/integrations/gemini.ts`):**
  - Exposes `generateStructuredJson<T>({ systemPrompt, userPayload, schema, model, timeoutMs })`.
  - Wraps untrusted text via `prompt-guard.ts` before calling Gemini.
- **Retries, Idempotency & Error Handling:**
  - Enforces an `AbortController` timeout at `AI_TIMEOUT_MS` (`8s`).
  - Retries **once** (`300ms` backoff) only on transient `429` or `503`; immediately trips to `fallback.ts` on second failure or schema mismatch.
  - **Circuit Breaker:** 3 consecutive failures within `60s` open the circuit for `60s` so bulk batches don't stall waiting on timeouts.
  - **Idempotency:** `raw_messages.content_hash` prevents redundant Gemini calls for identical re-submitted text within the same batch/replay.
- **Cost, Rate Limits & Fallback Plan:**
  - `gemini-2.5-flash` keeps prototype token costs minimal; bulk endpoint bounds concurrency to `5` calls (`p-limit`).
  - **Fallback Plan:** `src/server/agents/fallback.ts` extracts urgency, language script, resources, and explicit keywords deterministically with `is_fallback = true`, `confidence <= 0.45`, and `needs_human_verification = true`.
- **Testing / Sandbox Mode:**
  - Unit & integration tests mock `gemini.ts` via Vitest (`vi.mock`) using deterministic JSON fixtures plus forced `503`/timeout simulations; `tests/e2e` can run against mock mode (`MOCK_AI=true` in test env only).

---

## 3. File Storage (Supabase Storage — Bulk CSV/JSON Archives)

- **Why We Use It:** Persist uploaded bulk ingestion CSV/JSON files and replay snapshots outside the serverless filesystem.
- **Required Env Variables:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` (`crisissense-batches`).
- **SDK / Package:** `@supabase/supabase-js`
- **Setup Steps:**
  1. Create a **private** bucket named `crisissense-batches` in Supabase Storage (public access disabled).
  2. Add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to server `.env`.
- **Backend Wrapper (`src/server/integrations/storage.ts`):**
  - `archiveBulkBatch(batchId, sanitizedPayload)` uploads PII-masked batch JSON for audit reproducibility.
- **Retries, Idempotency & Error Handling:**
  - Keyed deterministically by `batches/<batch_id>.json` (idempotent upsert).
  - Non-blocking on MVP bulk triage: if storage upload fails, log structured warning and continue database persistence.
- **Cost, Rate Limits & Fallback Plan:**
  - Files capped at `2 MB` per batch (`50` messages). Fallback: skip archive and store `batch_id` metadata in PostgreSQL `raw_messages`.
- **Testing / Sandbox Mode:**
  - Mock `storage.ts` in Vitest; use local Supabase CLI or a dedicated dev bucket for integration checks.

---

## 4. Transactional Email (Resend / SMTP — Auth Reset & Magic Links)

- **Why We Use It:** Deliver password-reset links and optional V2 magic-link logins reliably without managing a mail server.
- **Required Env Variables:** `RESEND_API_KEY`, `EMAIL_FROM` (`noreply@crisissense.local`).
- **SDK / Package:** `resend`
- **Setup Steps:** Verify sender domain in Resend (or use Resend sandbox `onboarding@resend.dev` in dev) and add `RESEND_API_KEY` to `.env`.
- **Backend Wrapper (`src/server/integrations/email.ts`):**
  - `sendPasswordResetEmail(to, resetUrl)` and `sendMagicLinkEmail(to, magicUrl)`.
- **Webhooks, Retries & Error Handling:**
  - Retries `2x` on `5xx` with exponential backoff; **never** leaks token or email existence in API error responses.
  - No inbound webhooks required in MVP; V2 bounce webhooks verify HMAC signature before logging.
- **Fallback Plan:** In local development when `RESEND_API_KEY` is unset, `email.ts` logs a **redacted** dev notice (`[DEV EMAIL] Reset link generated for <user_id>`) without breaking local signup/testing.
- **Testing / Sandbox Mode:** Assert `email.ts` payload in Vitest mocks or use Resend test mode (`delivered@resend.dev`).

---

## 5. Geocoding & Map Tiles (OpenStreetMap / Nominatim + Leaflet — Bonus Map)

- **Why We Use It:** Convert **human-confirmed** verified place names into coordinates for `/map` (`LATER-5`) using free open map tiles.
- **Required Env Variables:** `GEOCODER_USER_AGENT` (`CrisisSense-Prototype/1.0`)
- **SDK / Package:** `leaflet` (client map rendering only), server `fetch` to Nominatim (`https://nominatim.openstreetmap.org/search`) inside `src/server/integrations/geocoder.ts`.
- **Safety Gate & Fallback Plan:**
  - **Strict Rule:** `geocoder.ts` is **only** invoked when an operator clicks `Confirm` or `Edit` with an explicit verified location, or when exact verified seed coordinates match. Never auto-geocode unverified citizen guesses.
  - **Rate Limit:** Nominatim allows `1 req/sec`; cache verified place coordinates in memory/DB and degrade gracefully (incident stays confirmed in Queue even if geocoding times out; simply remains unplotted on `/map`).

---

## 6. Payments (Stripe / Razorpay — Explicitly Out of Scope)

- Per `PRD.md` Section 3 (Non-Goals), CrisisSense is an internal/civic disaster-triage decision-support prototype and **does not process payments, subscriptions, or donations**. No Stripe or Razorpay SDKs should be installed unless a future PRD explicitly introduces commercial licensing, in which case it must be isolated behind `src/server/integrations/payments.ts` with idempotency keys and webhook signature verification.
