# CrisisSense: AI Emergency Triage Command Center

> [!CAUTION]
> **Decision-Support Prototype:** CrisisSense is a hackathon/control-room decision-support prototype, **not** a real emergency service. It never auto-dispatches rescue teams and must not replace official emergency numbers (e.g., 112, 100, 108).

**One-line description:** An AI-assisted emergency triage command center that converts noisy multilingual citizen messages (Hindi, romanized Bengali, English) into a ranked, explainable, human-verifiable action queue.

> [!NOTE]
> **Repository Status:** Currently contains the complete pre-implementation specification suite (`PRD.md` through `TESTING.md`). Application scaffolding (`package.json`, `src/`, `prisma/`) is scheduled in `PLAN.md` Phase 1. Commands below reflect the exact blueprint in `ARCHITECTURE.md` and `SETUP.md`.

---

## Screenshots (Placeholders)

| Live Priority Queue (`/`) | Incident Trace & Verification (`/incidents/[id]`) |
|---|---|
| `![Live Triage Queue Placeholder](docs/screenshots/queue-dark.png)` | `![Incident Verification Placeholder](docs/screenshots/incident-trace.png)` |

| Verified-Locations Map (`/map`) | Trust & Hallucination Panel (`/trust`) |
|---|---|
| `![Verified Map Placeholder](docs/screenshots/verified-map.png)` | `![Trust Panel Placeholder](docs/screenshots/trust-panel.png)` |

---

## Key Features

- **Multilingual Schema Extraction (MVP):** Uses Gemini structured JSON output for Hindi, romanized Bengali, English, and code-mixed messages (`language`, `location` nullable, `people_count`, `injuries`, `resources_needed`, `urgency`, `confidence`, `reason`).
- **Zero-Hallucination & Human Verification (MVP):** Unknown fields stay `null`; low-confidence, prank, or missing-location reports auto-flag as `Needs human verification` with `Confirm` / `Edit` / `Reject` actions.
- **Security & Privacy Built-In (MVP):** Server-side Gemini calls only, PII masking (`[PHONE_MASKED_XXXX]`), prompt-injection delimiters, XSS sanitization, Argon2id + `HttpOnly` JWT cookies, and role-based access.
- **Graceful Fallback Engine (MVP):** Circuit breaker switches to a deterministic rule-based multilingual extractor if Gemini fails or times out.
- **5-Agent Modular Pipeline (V2):** `Extractor → Prioritizer → Deduper → Planner → Auditor` with versioned prompts (`/prompts/*.md`), location-gated deduplication (never merges without location), and advisory-only team suggestions.
- **Max-Level Bonus Capabilities (Later):** "Simulate Night" replay mode, Trust & Hallucination benchmark panel, EN/HI/BN UI localization, voice intake, and verified-only incident map.

---

## Tech Stack

- **Frontend / Full-Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4
- **Validation & Security:** Zod, Jose (JWT), Argon2, DOMPurify
- **AI & Agents:** Google Gemini (`@google/genai`) + deterministic TypeScript fallback engine
- **Database & ORM:** PostgreSQL 16 + Prisma ORM
- **Testing:** Vitest, React Testing Library, Playwright, `axe-core`
- **Hosting:** Vercel + Supabase (PostgreSQL & Storage)

---

## Quick Start (5 Steps)

1. **Install dependencies:** `npm install`
2. **Configure environment:** Copy `.env.example` to `.env` and add `DATABASE_URL`, `GEMINI_API_KEY`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `PII_HASH_SALT`.
3. **Initialize database:** `npx prisma migrate dev` followed by `npx prisma db seed`.
4. **Start development server:** `npm run dev`
5. **Open app:** Visit `http://localhost:3000` and sign in with a seeded account from `DATABASE.md` (or register an Operator account).

*(See `SETUP.md` for OS-specific Windows/macOS/Linux instructions and troubleshooting.)*

---

## Environment Variables

| Name | Purpose | Example Value |
|---|---|---|
| `DATABASE_URL` | Pooled PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/crisissense` |
| `DIRECT_URL` | Direct Postgres URL for Prisma migrations | `postgresql://postgres:postgres@localhost:5432/crisissense` |
| `GEMINI_API_KEY` | Server-side Google Gemini API key | `AIzaSy...` (keep secret) |
| `GEMINI_MODEL_PRIMARY` | Primary extraction/agent model | `gemini-2.5-flash` |
| `JWT_ACCESS_SECRET` | Secret for 15-minute access JWTs | `replace-with-32-byte-random-hex` |
| `JWT_REFRESH_SECRET` | Secret for 7-day refresh JWTs | `replace-with-different-32-byte-hex` |
| `PII_HASH_SALT` | Salt for deterministic content/PII hashing | `replace-with-random-salt` |
| `NEXT_PUBLIC_APP_URL` | Canonical frontend/API origin | `http://localhost:3000` |
| `AI_TIMEOUT_MS` | Gemini timeout before fallback triggers | `8000` |
| `CONFIDENCE_THRESHOLD` | Threshold below which review is required | `0.70` |

---

## Folder Structure Overview

```text
├── prisma/          # Prisma schema, SQL migrations, and seed script
├── prompts/         # Versioned markdown prompts for the 5-agent pipeline
├── src/
│   ├── app/         # Next.js App Router pages & /api/v1/* Route Handlers
│   ├── components/  # UI primitives, triage cards, intake, map, and trust views
│   ├── lib/         # i18n dictionaries, Zod schemas, formatters
│   └── server/      # DB client, security guards, agents, integrations, services
└── tests/           # Unit, integration, and Playwright E2E tests
```

---

## Planned Scripts (Per `ARCHITECTURE.md`)

Once Phase 1 scaffolding is generated in `package.json`:

- `npm run dev` — Start Next.js development server on port `3000`
- `npm run build` — Build production Next.js bundle
- `npm run start` — Serve production build
- `npm run lint` — Run ESLint across `src/` and `tests/`
- `npm run typecheck` — Run `tsc --noEmit`
- `npm test` — Run Vitest unit and integration tests
- `npm run test:e2e` — Run Playwright end-to-end & accessibility tests
- `npm run db:migrate` — Run `prisma migrate dev`
- `npm run db:seed` — Run `prisma db seed`

---

## Contributing & License

1. Read `AGENTS.md` and the source-of-truth specs (`PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`) before editing.
2. Build one feature at a time per `FEATURES.md` and update `PLAN.md` checkboxes.
3. All PRs must pass `lint`, `typecheck`, `test`, and zero-hallucination / PII-masking checks.

**License:** MIT License (prototype & educational/civic disaster-tech reference).
