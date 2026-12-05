# MVP Feature Build Guide (`FEATURES.md`): CrisisSense

> [!IMPORTANT]
> **Execution Rule:** Build **one feature at a time** in the order below. After finishing a feature and verifying its acceptance checklist, update the corresponding checkboxes in `PLAN.md`. **Do not start the next feature until the user confirms.**
> Every screen, color, font, and state must follow `DESIGN.md` strictly.

---

## Feature 1: Prototype Safety Shell, Navigation & Accessible Theme Base

- **Covers (`PRD.md`):** `MVP-1` — *"As a control-room operator, I need a clear, mobile-friendly interface in dark or light mode with an unmistakable prototype notice so I never confuse simulation data with live 112 dispatch."*
- **Screens & Components (`DESIGN.md`):** Root layout, `PrototypeBanner`, `Navbar` (with AI Health Pill, `ThemeToggle`), `Button`, `Input`, `Card`, `Badge`, `Toast`.
- **Database & API:** `GET /api/v1/health` (no table; pings DB & AI circuit state).
- **Step-by-Step Build Order:**
  1. Define all Light & Dark HEX CSS variables from `DESIGN.md` in `src/app/globals.css`.
  2. Configure Google Fonts (`Inter`, `Noto Sans Devanagari`, `Noto Sans Bengali`, `JetBrains Mono`) in `src/app/layout.tsx`.
  3. Build `PrototypeBanner` (sticky top, `--color-warning-bg`, always visible) and skip-to-content link.
  4. Build responsive `Navbar` with `ThemeToggle` and live `/api/v1/health` indicator.
  5. Build reusable `src/components/ui/*` primitives implementing all 6 states (`default`, `hover`, `focus`, `disabled`, `loading`, `error`).
- **Edge Cases, Validation & States:**
  - *Loading:* Health pill shows subtle pulse before `/health` resolves.
  - *Empty / Error:* If `/health` returns `503` or network fails, pill turns `--color-warning-bg` (`Degraded / Offline`).
  - *Mobile (`360px`):* Nav links collapse into accessible drawer; prototype banner wraps cleanly without horizontal overflow.
- **Acceptance Criteria:**
  - [ ] All HEX colors and fonts match `DESIGN.md` with zero custom additions.
  - [ ] Prototype disclaimer is visible on every route on desktop and mobile.
  - [ ] Keyboard `Tab` navigation shows `2px solid --color-primary` focus rings everywhere.
  - [ ] Light/Dark theme switch persists across reload without hydration flicker.

---

## Feature 2: Operator Authentication & Role-Based Access (`MVP-2`)

- **Covers (`PRD.md`):** `MVP-2` — *"As a shift supervisor, I need operators to authenticate with role-based permissions so verification actions are attributable and auditors remain read-only."*
- **Screens & Components (`DESIGN.md`):** `/login` screen (`Input`, `Button`, `Card`, `Toast`).
- **Database & API:** `users`, `refresh_tokens`; `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`.
- **Step-by-Step Build Order:**
  1. Implement Argon2id hashing and `jose` JWT signing/verification in `src/server/security/auth.ts`.
  2. Implement rate limiter (`10 req/min/IP` on auth) and standard error handler.
  3. Create `/api/v1/auth/*` Route Handlers setting `HttpOnly`, `SameSite=Lax` cookies and rotating `refresh_tokens`.
  4. Add Next.js `middleware.ts` protecting `/`, `/ingest`, `/incidents/*`, `/map`, `/trust`, `/audit`.
  5. Build `/login` UI with Sign-In / Sign-Up tabs and inline error states.
- **Edge Cases, Validation & States:**
  - *Validation:* Valid email format; password `>= 10` chars; `409` on duplicate email.
  - *Loading:* Submit button enters `Loading` state (`"Signing in..."`) and disables inputs.
  - *Error:* Invalid credentials return `401` with generic message (*"Invalid email or password"*) in inline banner.
  - *Security:* Refresh token reuse immediately revokes token family.
- **Acceptance Criteria:**
  - [ ] Unauthenticated visit to `/` redirects to `/login`; API returns `401`.
  - [ ] Login sets `HttpOnly` cookies (never stored in `localStorage`).
  - [ ] `AUDITOR` role receives `403` when attempting `POST /incidents/:id/verify`.
  - [ ] Logout revokes refresh token in DB and clears cookies.

---

## Feature 3: Single & Bulk Message Intake with PII Masking & Security (`MVP-3`)

- **Covers (`PRD.md`):** `MVP-3` — *"As an operator, I need to paste single or bulk multilingual citizen messages safely, knowing phone numbers/IDs are masked and prompt-injection/XSS attacks are neutralized."*
- **Screens & Components (`DESIGN.md`):** `/ingest` screen (`SingleIntakeForm`, `BulkUploadForm`, `Input`, `Button`, `Toast`).
- **Database & API:** `raw_messages`; `POST /api/v1/messages/triage`, `POST /api/v1/messages/bulk`, `GET /api/v1/messages`.
- **Step-by-Step Build Order:**
  1. Implement `pii-masker.ts` (regex masking for Indian/international phone numbers, emails, 12-digit Aadhaar-like IDs → `[PHONE_MASKED_3210]`, `[EMAIL_MASKED]`, `[ID_MASKED]`).
  2. Implement `sanitizer.ts` (strip HTML/script tags, normalize Unicode) and `prompt-guard.ts` (detect injection patterns like `"ignore previous instructions"` and wrap text in `<UNTRUSTED_CITIZEN_MESSAGE>`).
  3. Build `/ingest` Single & Bulk forms (max `50` messages per bulk request, line-separated or JSON array).
  4. Wire `POST /api/v1/messages/triage` and `/bulk` to persist masked + hashed `raw_messages`.
- **Edge Cases, Validation & States:**
  - *Validation:* Empty/whitespace-only message (`< 3` chars) rejected with `400`; bulk `> 50` items rejected with `400 BATCH_LIMIT_EXCEEDED`.
  - *Loading:* Progress indicator for bulk batch submission.
  - *Empty / Error:* Empty bulk file shows inline validation hint; partial bulk failures return per-item status without dropping valid items.
- **Acceptance Criteria:**
  - [ ] Phone numbers and emails are masked before DB `masked_text` save and never appear unmasked in API responses to Operators.
  - [ ] `<script>alert(1)</script>` or `<img onerror=...>` is stripped and rendered strictly as safe plain text.
  - [ ] Prompt-injection phrases set `injection_flagged = true` and force `needs_human_verification = true`.

---

## Feature 4: Gemini Schema-Validated Extraction & Fallback Engine (`MVP-4`, `MVP-7`)

- **Covers (`PRD.md`):** `MVP-4` & `MVP-7` — *"As an operator, I need Gemini to extract structured triage fields from Hindi/romanized Bengali/English text without inventing missing locations, and automatically fall back if Gemini fails."*
- **Screens & Components (`DESIGN.md`):** `/ingest` Live Extraction Preview card + Navbar AI Health Pill.
- **Database & API:** `triage_extractions`, `incidents`; called inside `POST /api/v1/messages/triage` and `/bulk`.
- **Step-by-Step Build Order:**
  1. Define strict Zod extraction schema (`language`, `location` nullable, `people_count` nullable int, `injuries` nullable string, `resources_needed` string[], `urgency` enum, `confidence` `0..1`, `reason` non-empty string).
  2. Implement `src/server/integrations/gemini.ts` with server-only `GEMINI_API_KEY`, `responseSchema`, `8000ms` timeout, and 3-failure circuit breaker.
  3. Implement `src/server/agents/fallback.ts` using multilingual keyword dictionaries (Hindi/romanized Bengali/English flood, fire, trapped, medical, prank patterns), setting `is_fallback = true`, `confidence <= 0.45`, and `location = null` unless explicitly matched.
  4. Enforce verification trigger: `needs_human_verification = true` whenever `confidence < 0.70`, `location === null`, `is_fallback === true`, or `injection_flagged === true`.
- **Edge Cases, Validation & States:**
  - *Zero Hallucination:* If input has no place name (*"please help pani bhar gaya"*), `location` **must** be `null`.
  - *AI Failure / Timeout:* Fallback returns valid structured extraction within `< 50ms` and sets Navbar pill to `Fallback Active`.
  - *Validation Error:* If Gemini returns malformed JSON, Zod catches it and triggers `fallback.ts` cleanly.
- **Acceptance Criteria:**
  - [ ] Schema-validated JSON returned for Hindi, romanized Bengali, English, and mixed sentences.
  - [ ] Missing location consistently yields `location: null` and `needs_human_verification: true`.
  - [ ] Simulated Gemini `503`/timeout triggers deterministic fallback with `0` unhandled exceptions.

---

## Feature 5: Ranked Priority Action Queue (`MVP-5`)

- **Covers (`PRD.md`):** `MVP-5` — *"As a control-room operator, I need a ranked queue (`Critical` → `High` → `Medium` → `Low`) showing a plain reason, masked text, and missing-data flags on every card."*
- **Screens & Components (`DESIGN.md`):** `/` Live Triage Command Queue (`KPI Strip`, `FilterToolbar`, `QueueList`, `TriageCard`, `Badge`).
- **Database & API:** `incidents`, `raw_messages`; `GET /api/v1/incidents`.
- **Step-by-Step Build Order:**
  1. Implement `incident.service.ts` sorting by `urgency_rank ASC, needs_human_verification DESC, created_at DESC` with `page`/`page_size` pagination and filter params (`urgency`, `verification_status`, `search`).
  2. Build `GET /api/v1/incidents` endpoint returning masked text and extracted summary.
  3. Build `/` page with TanStack Query (`10s` polling + URL search param filters), KPI strip, and `TriageCard` strictly following `DESIGN.md` urgency color mapping.
- **Edge Cases, Validation & States:**
  - *Loading:* 4 skeleton cards matching `TriageCard` layout.
  - *Empty:* Helpful empty state (*"No open incidents match current filters. Submit a message in Ingest or clear filters."*) with quick link to `/ingest`.
  - *Error:* Inline error banner with `"Retry"` button if queue fetch fails.
- **Acceptance Criteria:**
  - [ ] `Critical` cards always sort above `High`, `Medium`, and `Low`.
  - [ ] Every card visibly renders a non-empty `reason` and explicit `Location: Unknown (Needs Verification)` badge when `location_raw` is `null`.
  - [ ] Responsive layout works cleanly at `360px` mobile and `1280px` desktop.

---

## Feature 6: Human-in-the-Loop Verification (`Confirm / Edit / Reject`) (`MVP-6`)

- **Covers (`PRD.md`):** `MVP-6` — *"As an operator, I need to Confirm, Edit, or Reject flagged incidents so no unverified or prank report is acted upon without human accountability."*
- **Screens & Components (`DESIGN.md`):** `TriageCard` footer actions, `EditIncidentModal`, `/incidents/[id]`, `Toast`.
- **Database & API:** `incidents`, `verification_actions`; `POST /api/v1/incidents/:id/verify`.
- **Step-by-Step Build Order:**
  1. Implement `POST /api/v1/incidents/:id/verify` inside a Prisma transaction: validate role (`OPERATOR`/`SUPERVISOR`/`ADMIN`), snapshot `previous_state`, apply `CONFIRM` / `EDIT` / `REJECT`, update `is_location_verified` only if a concrete verified location is supplied/confirmed, and insert immutable `verification_actions` row.
  2. Add inline `Confirm` and `Reject` actions on `TriageCard` (with brief confirmation/note prompt on `Reject`).
  3. Build `EditIncidentModal` allowing correction of `urgency`, `location_verified`, `people_count`, `injuries_summary`, `resources_needed`, and `operator_note`.
- **Edge Cases, Validation & States:**
  - *Conflict:* Attempting to verify an already `REJECTED` incident returns `409 ALREADY_REJECTED`.
  - *Loading:* Clicked action button enters `Loading` state and locks sibling card actions until response settles.
  - *Error:* Failed verification displays inline card/modal error without discarding user's modal edits.
- **Acceptance Criteria:**
  - [ ] `Confirm` clears `needs_human_verification`, updates badge to `CONFIRMED`, and writes a `verification_actions` row.
  - [ ] `Edit` persists corrected fields, records diff (`previous_state` vs `new_state`), and sets `verification_status = EDITED`.
  - [ ] `Reject` moves prank/spam to `REJECTED` status (hidden from default active queue, visible via filter and `/audit`).
