# Implementation Roadmap (`PLAN.md`): CrisisSense

> [!NOTE]
> Derived from `PRD.md`, `ARCHITECTURE.md`, `DATABASE.md`, and `API.md`. Every task is sized under **1–2 hours**, ordered as **vertical slices** so the application remains runnable after every phase.

---

## Phase 1: Foundation & Database (Runnable Shell + Health Check)

- [x] **1.1 Scaffold Next.js 15 + TypeScript + Tailwind v4 project** (`Depends on: none`)
  - **Build:** Initialize `package.json`, `tsconfig.json`, `next.config.ts` (with CSP headers), `.env.example`, and scripts (`dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:e2e`, `db:migrate`, `db:seed`).
  - **Files:** `package.json`, `tsconfig.json`, `next.config.ts`, `.env.example`
  - **Verify:** `npm run dev` starts cleanly on `http://localhost:3000`.
- [x] **1.2 Apply `DESIGN.md` tokens & Prototype Safety Shell** (`Depends on: 1.1`)
  - **Build:** Configure light/dark HEX CSS variables in `globals.css`, load `Inter`, `Noto Sans Devanagari`, `Noto Sans Bengali`, `JetBrains Mono`, and build `PrototypeBanner`, `Navbar`, `ThemeToggle`, and core UI primitives (`Button`, `Input`, `Card`, `Badge`, `Toast`).
  - **Files:** `src/app/globals.css`, `src/app/layout.tsx`, `src/components/layout/*`, `src/components/ui/*`
  - **Verify:** Home placeholder renders with dark/light toggle and persistent prototype banner at `360px` and `1280px`.
- [x] **1.3 Setup Prisma schema, initial migrations & seed script** (`Depends on: 1.1`)
  - **Build:** Translate all tables, constraints, and indexes from `DATABASE.md` into `prisma/schema.prisma`, create DB client singleton, and write `prisma/seed.ts` (3 users, 5 sample incidents, 15 benchmark cases).
  - **Files:** `prisma/schema.prisma`, `prisma/seed.ts`, `src/server/db.ts`
  - **Verify:** `npx prisma migrate dev` and `npx prisma db seed` succeed without errors.
- [x] **1.4 Implement `GET /api/v1/health` & standard error handler** (`Depends on: 1.3`)
  - **Build:** Create standard API error envelope helper and DB connectivity health endpoint.
  - **Files:** `src/app/api/v1/health/route.ts`, `src/server/security/errors.ts`
  - **Verify:** `curl http://localhost:3000/api/v1/health` returns `200 OK` with `"database": "connected"`.

**Phase 1 Definition of Done:** App boots locally, Postgres migrations/seed run cleanly, prototype disclaimer & theme tokens render, and `/api/v1/health` returns `200`.

---

## Phase 2: Auth, Security & PII Masking (Runnable Login + Protected Shell)

- [x] **2.1 Build PII masker, XSS sanitizer & prompt-injection guard** (`Depends on: 1.1`)
  - **Build:** Mask phone numbers/emails/IDs (`pii-masker.ts`), strip HTML/script tags (`sanitizer.ts`), and wrap citizen text in `<UNTRUSTED_CITIZEN_MESSAGE>` tags (`prompt-guard.ts`).
  - **Files:** `src/server/security/pii-masker.ts`, `src/server/security/sanitizer.ts`, `src/server/security/prompt-guard.ts`
  - **Verify:** Unit tests pass for Hindi/Bengali/English PII masking, `<script>` stripping, and injection flagging.
- [x] **2.2 Implement JWT auth, Argon2id hashing, refresh rotation & RBAC** (`Depends on: 1.3`)
  - **Build:** Auth utilities, sliding-window rate limiter, and `/api/v1/auth/*` (`register`, `login`, `refresh`, `logout`, `me`, `password-reset/*`).
  - **Files:** `src/server/security/auth.ts`, `src/server/security/rate-limit.ts`, `src/app/api/v1/auth/**`
  - **Verify:** Integration tests confirm login sets `HttpOnly` cookies, `/me` returns user, and unauthenticated requests return `401`.
- [x] **2.3 Build `/login` screen & auth middleware** (`Depends on: 1.2, 2.2`)
  - **Build:** Login/Signup tabs, form validation, error states, and route protection redirecting unauthenticated users to `/login`.
  - **Files:** `src/app/(auth)/login/page.tsx`, `src/middleware.ts`
  - **Verify:** Operator can sign in as `priya.operator@crisissense.local` in browser and land on `/`.

**Phase 2 Definition of Done:** Auth flow works end-to-end with `HttpOnly` cookies, protected routes reject anonymous traffic, and security/PII unit tests pass.

---

## Phase 3: Core Triage Vertical Slice (Ingest → Gemini/Fallback → Queue → Verify)

- [x] **3.1 Build Gemini integration + deterministic fallback engine** (`Depends on: 2.1`)
  - **Build:** Server-only `@google/genai` client with strict Zod `responseSchema`, `8s` timeout, circuit breaker, and deterministic multilingual regex/keyword fallback (`fallback.ts`).
  - **Files:** `src/server/integrations/gemini.ts`, `src/server/agents/fallback.ts`, `src/lib/validators/triage.ts`
  - **Verify:** Unit tests verify schema validity, `null` preservation for missing locations, and fallback activation on mocked Gemini `503`/timeout.
- [x] **3.2 Implement `POST /api/v1/messages/triage` & `/bulk`** (`Depends on: 2.1, 3.1`)
  - **Build:** `triage.service.ts` persisting `raw_messages`, `triage_extractions`, and `incidents` inside a Prisma transaction, with `CONFIDENCE_THRESHOLD` (`< 0.70`) or missing location flagging `needs_human_verification = true`.
  - **Files:** `src/server/services/triage.service.ts`, `src/app/api/v1/messages/triage/route.ts`, `src/app/api/v1/messages/bulk/route.ts`
  - **Verify:** Integration test posts code-mixed Hindi/Bengali/English messages and verifies masked PII and `null` location in DB.
- [x] **3.3 Build `GET /api/v1/incidents` & Live Priority Queue UI (`/`)** (`Depends on: 1.2, 3.2`)
  - **Build:** Ranked queue query (`Critical → High → Medium → Low`), KPI strip, filter toolbar, `TriageCard` with visible `reason`, and `/ingest` screen for single & bulk paste.
  - **Files:** `src/server/services/incident.service.ts`, `src/app/api/v1/incidents/route.ts`, `src/app/(dashboard)/page.tsx`, `src/app/(dashboard)/ingest/page.tsx`, `src/components/triage/*`, `src/components/ingest/*`
  - **Verify:** Submitting a message on `/ingest` immediately appears ranked on `/` with a reason and masked PII.
- [x] **3.4 Implement `POST /api/v1/incidents/:id/verify` & `Confirm / Edit / Reject` UI** (`Depends on: 3.3`)
  - **Build:** Transactional verification endpoint updating `incidents` + appending `verification_actions`, plus `EditIncidentModal` and inline card actions.
  - **Files:** `src/app/api/v1/incidents/[id]/verify/route.ts`, `src/components/incident/EditIncidentModal.tsx`
  - **Verify:** Operator can `Confirm`, `Edit` missing location, or `Reject` a prank; audit row is created and queue updates.

**Phase 3 Definition of Done:** Full MVP loop is live and usable end-to-end (login → ingest single/bulk → ranked queue with reason → Confirm/Edit/Reject + fallback safety).

---

## Phase 4: V2 Multi-Agent Pipeline, Location-Gated Deduper & Audit

- [x] **4.1 Add versioned prompts (`/prompts/*.md`) & 5-Agent pipeline** (`Depends on: 3.1`)
  - **Build:** Create `extractor.v1.md`, `prioritizer.v1.md`, `deduper.v1.md`, `planner.v1.md`, `auditor.v1.md`, prompt loader, and `pipeline.ts` recording `agent_traces`.
  - **Files:** `prompts/*.md`, `src/server/agents/*.ts`
  - **Verify:** Every processed message records 5 ordered `agent_traces` rows with `prompt_version`.
- [x] **4.2 Enforce location-gated Deduper & advisory-only Planner** (`Depends on: 4.1`)
  - **Build:** Deduper merges only when `location` is non-null and matches an open incident; Planner saves priority-ordered `resource_suggestions` with `advisory_only = true`.
  - **Files:** `src/server/agents/deduper.ts`, `src/server/agents/planner.ts`
  - **Verify:** Unit & integration tests prove two missing-location messages **never** merge, while two `"Salt Lake Sector 5"` messages merge and increment `duplicate_count`.
- [x] **4.3 Build `/incidents/[id]` detail trace view & `/audit` screen** (`Depends on: 3.4, 4.2`)
  - **Build:** Full incident detail page, 5-stage trace timeline, advisory suggestions panel, and Supervisor/Auditor `/audit` log table (`/api/v1/audit-logs`).
  - **Files:** `src/app/(dashboard)/incidents/[id]/page.tsx`, `src/app/(dashboard)/audit/page.tsx`, `src/app/api/v1/incidents/[id]/**`, `src/app/api/v1/audit-logs/route.ts`
  - **Verify:** Clicking `Inspect Trace` shows all 5 agent outputs; `/audit` logs every `Confirm`/`Edit`/`Reject`.

**Phase 4 Definition of Done:** Multi-agent pipeline, location-gated deduplication, advisory suggestions, and audit screens operate cleanly.

---

## Phase 5: Bonus Integrations (Max-Level Features)

- [x] **5.1 Implement "Simulate Night" replay engine & UI** (`Depends on: 3.2`)
  - **Build:** `replay.service.ts`, `/api/v1/replay/sessions/*`, and `1x/2x/5x` controls on `/ingest` streaming seeded cyclone/flood messages.
  - **Files:** `src/server/services/replay.service.ts`, `src/app/api/v1/replay/**`, `src/components/ingest/ReplayControls.tsx`
  - **Verify:** Starting a replay streams messages into `/` live queue without duplicating completed sessions.
- [x] **5.2 Build Trust & Hallucination Evaluation Panel (`/trust`)** (`Depends on: 4.1`)
  - **Build:** `trust.service.ts` running `benchmark_cases`, computing accuracy & hallucination rate, `/api/v1/trust/*`, and `/trust` UI.
  - **Files:** `src/server/services/trust.service.ts`, `src/app/api/v1/trust/**`, `src/app/(dashboard)/trust/page.tsx`
  - **Verify:** Running evaluation displays `schema_validity_rate`, `urgency_accuracy`, and `hallucination_rate`.
- [x] **5.3 Add Verified-Only Incident Map (`/map`)** (`Depends on: 3.4`)
  - **Build:** `/api/v1/map/incidents` filtering `is_location_verified = true`, Leaflet map component, and banner showing excluded unverified count.
  - **Files:** `src/app/api/v1/map/incidents/route.ts`, `src/app/(dashboard)/map/page.tsx`, `src/components/map/VerifiedIncidentMap.tsx`
  - **Verify:** Unverified/`null` incidents never appear on `/map`; confirming + geocoding an incident places its pin on `/map`.
- [x] **5.4 Add Hindi/Bengali UI localization & Voice Input** (`Depends on: 1.2, 3.3`)
  - **Build:** `en.json`, `hi.json`, `bn.json` UI translations with `LocaleToggle`, plus browser Web Speech API `VoiceInput` feeding `/ingest`.
  - **Files:** `src/lib/i18n/*`, `src/components/layout/LocaleToggle.tsx`, `src/components/ingest/VoiceInput.tsx`
  - **Verify:** Switching UI to Hindi/Bengali translates navigation, headers, and action labels cleanly.

**Phase 5 Definition of Done:** All 5 bonus capabilities function without breaking core MVP safety invariants.

---

## Phase 6: Polish, Accessibility, Testing & 24-Hour Launch

- [ ] **6.1 Complete automated test suite & axe-core accessibility audit** (`Depends on: Phase 3–5`)
  - **Build:** Unit, API integration, adversarial security (prompt injection, XSS, zero-hallucination), and Playwright mobile/desktop E2E tests.
  - **Files:** `tests/unit/**`, `tests/integration/**`, `tests/e2e/**`
  - **Verify:** `npm run lint`, `npm run typecheck`, `npm test`, and `npm run test:e2e` all pass 100%.
- [ ] **6.2 Deploy to Vercel + Supabase & smoke test production** (`Depends on: 6.1`)
  - **Build:** Configure production env vars in Vercel, run `prisma migrate deploy` + seed against Supabase, verify `/api/v1/health` and live E2E flow.
  - **Files:** `.github/workflows/ci.yml`
  - **Verify:** Public prototype URL loads with HTTPS, prototype disclaimer, working triage, and zero leaked secrets.

**Phase 6 Definition of Done:** All tests green, WCAG AA verified, production URL deployed and smoke-tested within the 24-hour window.
