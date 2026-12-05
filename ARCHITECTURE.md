# System Architecture Specification (`ARCHITECTURE.md`): CrisisSense

> [!NOTE]
> This document reads `PRD.md` and `DESIGN.md` as the source of truth. **Do not write application code yet**—this file defines the blueprint before Phase 1 scaffolding begins.

---

## 1. Recommended Tech Stack

Simple, popular, well-documented tools chosen for a **24-hour build and deploy** without over-engineering:

| Layer | Choice | One-Line Rationale |
|---|---|---|
| **Frontend & UI** | **Next.js 15 (App Router) + React 19 + TypeScript** | Unified full-stack framework with fast SSR/RSC, file-based routing matching all 7 screens, and strong type safety. |
| **Styling** | **Tailwind CSS v4 (mapped to `DESIGN.md` CSS variables)** | Rapid mobile-first styling strictly bound to our light/dark HEX tokens without inventing ad-hoc CSS. |
| **Backend / API** | **Next.js Route Handlers (`/api/v1/*`) + Zod** | Co-located REST endpoints with zero extra server deployment and runtime schema validation at every boundary. |
| **AI & Multi-Agent** | **Google Gemini (`@google/genai`) + Deterministic Fallback** | Native structured JSON schema output for multilingual triage with an instant rule-based fallback on API failure. |
| **Database & ORM** | **PostgreSQL 16 (Supabase / Neon / Docker) + Prisma ORM** | Reliable relational ACID storage for incidents, audit trails, and migrations with clean TypeScript types. |
| **Auth & Security** | **Jose (JWT) + Argon2 + DOMPurify / Helmet-style CSP headers** | Standards-based stateless access cookies, rotating DB refresh tokens, and strict XSS/injection defense. |
| **Testing** | **Vitest + React Testing Library + Playwright + axe-core** | Fast unit/API tests, component verification, end-to-end flows, and automated accessibility checks. |
| **Hosting & Storage** | **Vercel (App/API) + Supabase (Postgres & Storage)** | One-click git push deployment within minutes and managed PostgreSQL + bulk-upload object storage. |

---

## 2. Complete Folder and File Structure

```text
crisissense/
├── .env.example                    # Safe environment variable template (no real secrets)
├── .github/
│   └── workflows/ci.yml            # Lint, typecheck, Vitest, and Playwright CI checks
├── next.config.ts                  # Security headers (CSP, X-Frame-Options) & image config
├── package.json                    # Scripts (dev, build, start, test, test:e2e, lint, typecheck)
├── tsconfig.json                   # Strict TypeScript config (@/* path alias)
├── vitest.config.ts                # Unit & integration test runner config
├── playwright.config.ts            # E2E browser test config
├── prisma/
│   ├── schema.prisma               # Database schema matching DATABASE.md
│   ├── migrations/                 # Versioned SQL migrations
│   └── seed.ts                     # Seed users, sample incidents, benchmark test set, replay data
├── prompts/                        # Modular, versioned agent prompt templates
│   ├── extractor.v1.md
│   ├── prioritizer.v1.md
│   ├── deduper.v1.md
│   ├── planner.v1.md
│   └── auditor.v1.md
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root shell, theme provider, fonts, prototype disclaimer banner
│   │   ├── globals.css             # DESIGN.md CSS variables (light & dark tokens)
│   │   ├── (auth)/
│   │   │   └── login/page.tsx      # Screen: /login
│   │   ├── (dashboard)/
│   │   │   ├── page.tsx            # Screen: / (Live Triage Command Queue)
│   │   │   ├── ingest/page.tsx     # Screen: /ingest (Single, Bulk, Voice, Simulate Night)
│   │   │   ├── incidents/[id]/page.tsx # Screen: /incidents/[id]
│   │   │   ├── map/page.tsx        # Screen: /map (Verified-locations only)
│   │   │   ├── trust/page.tsx      # Screen: /trust (Benchmark accuracy & hallucination panel)
│   │   │   └── audit/page.tsx      # Screen: /audit (Verification & governance logs)
│   │   └── api/v1/
│   │       ├── health/route.ts
│   │       ├── auth/
│   │       │   ├── register/route.ts
│   │       │   ├── login/route.ts
│   │       │   ├── refresh/route.ts
│   │       │   ├── logout/route.ts
│   │       │   ├── password-reset/request/route.ts
│   │       │   ├── password-reset/confirm/route.ts
│   │       │   └── me/route.ts
│   │       ├── messages/
│   │       │   ├── triage/route.ts
│   │       │   ├── bulk/route.ts
│   │       │   └── route.ts
│   │       ├── incidents/
│   │       │   ├── route.ts
│   │       │   └── [id]/
│   │       │       ├── route.ts
│   │       │       ├── verify/route.ts
│   │       │       ├── traces/route.ts
│   │       │       └── suggestions/route.ts
│   │       ├── map/incidents/route.ts
│   │       ├── replay/sessions/
│   │       │   ├── route.ts
│   │       │   └── [id]/
│   │       │       ├── route.ts
│   │       │       └── step/route.ts
│   │       ├── trust/
│   │       │   ├── metrics/route.ts
│   │       │   └── evaluate/route.ts
│   │       └── audit-logs/route.ts
│   ├── components/
│   │   ├── layout/                 # PrototypeBanner, Navbar, ThemeToggle, LocaleToggle
│   │   ├── ui/                     # Button, Input, Card, Modal, Table, Toast, Badge (per DESIGN.md)
│   │   ├── triage/                 # QueueList, TriageCard, VerificationBar, FilterToolbar
│   │   ├── ingest/                 # SingleIntakeForm, BulkUploadForm, VoiceInput, ReplayControls
│   │   ├── incident/               # EditIncidentModal, AgentTraceTimeline, SuggestionsPanel
│   │   ├── map/                    # VerifiedIncidentMap (Leaflet client wrapper)
│   │   └── trust/                  # TrustMetricsGrid, PromptVersionsTable
│   ├── lib/
│   │   ├── i18n/                   # en.json, hi.json, bn.json UI dictionaries
│   │   ├── validators/             # Shared Zod schemas (API requests & Gemini output schema)
│   │   └── formatters.ts           # Date, confidence %, and UI text helpers
│   └── server/
│       ├── db.ts                   # Prisma singleton client
│       ├── integrations/
│       │   ├── gemini.ts           # Server-only @google/genai wrapper + circuit breaker
│       │   ├── storage.ts          # Supabase/S3 bulk archive wrapper
│       │   ├── email.ts            # Resend/SMTP transactional email wrapper
│       │   └── geocoder.ts         # Verified geocoding lookup (only on human/exact confirm)
│       ├── security/
│       │   ├── auth.ts             # JWT sign/verify, Argon2 password hashing, RBAC guard
│       │   ├── pii-masker.ts       # Masks phone, email, Aadhaar/govt IDs before UI/logs
│       │   ├── prompt-guard.ts     # Delimiter wrapping & injection pattern detection
│       │   ├── sanitizer.ts        # XSS / HTML stripping & safe text normalization
│       │   └── rate-limit.ts       # Sliding-window rate limiter per IP/user
│       ├── agents/
│       │   ├── pipeline.ts         # Orchestrates Extractor → Prioritizer → Deduper → Planner → Auditor
│       │   ├── extractor.ts        # Schema-validated multilingual extraction
│       │   ├── prioritizer.ts      # Urgency tiering & plain-language reason generation
│       │   ├── deduper.ts          # Location-gated duplicate detection & merge guard
│       │   ├── planner.ts          # Advisory-only team & resource suggestion generator
│       │   ├── auditor.ts          # Zero-hallucination & suspicion/prank verification flagger
│       │   ├── fallback.ts         # Deterministic regex/keyword multilingual fallback engine
│       │   └── prompt-loader.ts    # Loads & caches versioned prompts from /prompts/*.md
│       └── services/
│           ├── triage.service.ts   # End-to-end single/bulk ingestion & persistence
│           ├── incident.service.ts # Queue queries & Confirm/Edit/Reject transactional logic
│           ├── replay.service.ts   # Simulate Night session playback
│           └── trust.service.ts    # Benchmark evaluation & hallucination rate scoring
└── tests/
    ├── unit/                       # PII masker, prompt guard, deduper gate, fallback, schema tests
    ├── integration/                # API route tests with mocked Gemini + test Postgres
    └── e2e/                        # Playwright critical operator journeys & axe-core checks
```

---

## 3. Data Flow Between Components

### 3.1 Single / Bulk Citizen Message Triage Flow
1. **Frontend (`/ingest` or quick-intake):** Operator submits raw text (or CSV/JSON batch) via `POST /api/v1/messages/triage` (or `/bulk`) with authenticated `HttpOnly` cookie + CSRF header.
2. **Backend Security Layer:**
   - Validates payload with Zod and checks rate limits (`rate-limit.ts`).
   - Strips HTML/script tags (`sanitizer.ts`) and masks PII (`pii-masker.ts`) to produce `masked_text` + SHA-256 `content_hash`.
   - Wraps untrusted citizen text in strict XML-style delimiters (`<UNTRUSTED_CITIZEN_MESSAGE>`) via `prompt-guard.ts`.
3. **AI Pipeline / Fallback (`agents/pipeline.ts`):**
   - Calls `integrations/gemini.ts` (`Extractor` → `Prioritizer` → `Deduper` → `Planner` → `Auditor`) using structured `responseSchema`.
   - If Gemini fails, times out (`> 8s`), or circuit breaker is open, automatically runs `agents/fallback.ts` (`is_fallback = true`, `confidence <= 0.45`, `needs_human_verification = true`).
   - `Deduper` searches open incidents **only when `location` is non-null**; if `location` is `null`, merging is blocked by code invariant.
   - `Auditor` verifies no fabricated facts exist and flags low-confidence (`< 0.70`), prank-like, or missing-location items as `needs_human_verification = true`.
4. **Database (`PostgreSQL`):** Inside a Prisma transaction, saves `raw_messages`, `triage_extractions`, `agent_traces`, creates or merges `incidents`, and stores advisory `resource_suggestions`.
5. **Frontend Queue (`/`):** Polls or invalidates TanStack Query cache (`GET /api/v1/incidents`), rendering ranked cards with visible `reason` and masked PII.

### 3.2 Human Verification Flow (`Confirm` / `Edit` / `Reject`)
1. Operator clicks `Confirm`, `Edit`, or `Reject` on a card or `/incidents/[id]`.
2. Frontend sends `POST /api/v1/incidents/:id/verify` with action, optional edited fields, and `operator_note`.
3. Backend checks RBAC, verifies incident exists, updates `incidents` (setting `is_location_verified = true` only if a concrete location is confirmed/provided), and inserts an immutable row in `verification_actions`.
4. Frontend updates queue optimistically/via invalidation and displays a `Success` toast.

---

## 4. State Management & Error-Handling Strategy

### State Management
- **Server State:** TanStack Query (`@tanstack/react-query`) manages `/api/v1/incidents`, `/trust/metrics`, and `/audit-logs` with `10s` polling on the live queue, stale-while-revalidate caching, and deterministic cache invalidation after `Confirm`/`Edit`/`Reject`.
- **URL State:** Queue filters (`urgency`, `verification_status`, `language`, `page`) live in URL search params (`useSearchParams`) so views are shareable and survive refresh.
- **Local UI State:** Theme (`dark`/`light`), locale (`en`/`hi`/`bn`), modal open/close, and form drafts live in lightweight React state/Context.

### Error-Handling Strategy
- **Typed Domain Errors:** Backend services throw typed errors (`ValidationError`, `AuthError`, `ForbiddenError`, `NotFoundError`, `RateLimitError`, `AiUnavailableError`) caught by a single API error handler returning the standard envelope defined in `API.md`.
- **AI Circuit Breaker:** After 3 consecutive Gemini failures within 60 seconds, the circuit opens for 60 seconds, routing directly to `fallback.ts` so operator throughput never stalls.
- **Frontend Boundaries:** Route-level `error.tsx` boundaries catch unexpected UI crashes; API mutation errors trigger inline card/modal error states plus accessible `role="alert"` toasts without losing operator form edits.

---

## 5. Naming Conventions, Code Style & Environment Variables

### Naming Conventions & Code Style
- **Files:** `kebab-case.ts` for utilities/services (`pii-masker.ts`), `PascalCase.tsx` for React components (`TriageCard.tsx`), `snake_case` for SQL tables/columns and JSON API snake_case payload keys where matching DB schemas (or consistent `snake_case` across API JSON contracts as specified in `API.md`).
- **Code Style:** Strict TypeScript (`strict: true`, no `any`), ESLint + Prettier, small pure functions (`< 40` lines where practical), Zod validation at every external boundary.

### Environment Variables List

| Variable | Required | Scope | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Yes | Server | PostgreSQL connection string (pooled) |
| `DIRECT_URL` | Yes (Supabase) | Server/CLI | Direct Postgres URL for Prisma migrations |
| `GEMINI_API_KEY` | Yes | Server only | Google Gemini API key (never prefixed with `NEXT_PUBLIC_`) |
| `GEMINI_MODEL_PRIMARY` | No | Server | Default `gemini-2.5-flash` |
| `GEMINI_MODEL_AUDITOR` | No | Server | Default `gemini-2.5-flash` (or `gemini-2.5-pro`) |
| `JWT_ACCESS_SECRET` | Yes | Server | 32+ byte secret for signing 15m access JWTs |
| `JWT_REFRESH_SECRET` | Yes | Server | 32+ byte secret for signing 7d refresh JWTs |
| `PII_HASH_SALT` | Yes | Server | Salt for deterministic content/PII hashing |
| `SUPABASE_URL` | Optional | Server | Supabase project URL for bulk upload Storage |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server only | Server-side storage access for bulk CSV/JSON archives |
| `RESEND_API_KEY` | Optional | Server only | Transactional email (password reset / magic link) |
| `EMAIL_FROM` | Optional | Server | Sender address for auth/shift emails |
| `NEXT_PUBLIC_APP_URL` | Yes | Client/Server | Canonical app origin (e.g., `http://localhost:3000`) |
| `AI_TIMEOUT_MS` | No | Server | Gemini request timeout before fallback (default `8000`) |
| `CONFIDENCE_THRESHOLD` | No | Server | Auto-flag human verification threshold (default `0.70`) |

---

## 6. Scalability & Performance Notes

- **24-Hour Prototype Target:** Comfortably handles `100–500` concurrent queued incidents and bulk batches of `50` messages per request on a single Vercel serverless tier + managed Postgres.
- **Bulk Ingestion Chunking:** Bulk uploads (`POST /api/v1/messages/bulk`) cap at `50` messages per request and process with bounded concurrency (`p-limit` = `5`) to respect Gemini RPM quotas and avoid serverless function timeouts.
- **Database Performance:** Composite index on `(deleted_at, status, urgency_rank, created_at DESC)` ensures sub-`20ms` queue reads; `raw_messages.content_hash` index enables instant exact-duplicate short-circuiting before invoking AI.
- **Prompt Caching:** Versioned markdown prompts under `/prompts/*.md` are loaded once into module memory in production to eliminate per-request disk I/O.
