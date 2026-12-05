# CrisisSense — AI Emergency Triage Command Center

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma_ORM-2D3748?style=flat-square&logo=postgresql&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-3.5_Flash_Lite-4285F4?style=flat-square&logo=google&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)

**An AI-powered emergency triage command center that turns noisy, code-mixed Hindi, romanized Bengali, and English citizen reports into a ranked, explainable, and human-verifiable action queue.**

> [!CAUTION]
> **Decision-Support Prototype Notice:** CrisisSense is a disaster-triage **decision-support prototype**, **not** a certified emergency dispatch service. It **never auto-dispatches** responders and must never replace official emergency numbers (e.g., `112`, `100`, `101`, `108`).

---

## Why CrisisSense?

During floods, cyclones, and urban disasters, control rooms are flooded with unstructured citizen messages mixing **Hindi**, **romanized Bengali**, and **English**—often inside the same sentence—with typos, emojis, missing locations, duplicate bystander reports, and occasional pranks.

CrisisSense helps operators triage faster **without guessing or losing human accountability**:
- **Unknown stays unknown (`null`):** Missing locations or headcounts are never fabricated.
- **Flagged for human verification:** Low-confidence, missing-location, fallback, prank, or prompt-injection reports require explicit **`Confirm` / `Edit` / `Reject`** actions.
- **Zero downtime under AI failure:** If Gemini times out or hits quota, a circuit breaker routes smoothly to a deterministic multilingual fallback engine.

---

## Architecture & Triage Pipeline

```mermaid
flowchart LR
    A["Citizen Messages\n(Hindi / Bengali / English)"] --> B["Security Gate\nXSS Strip + PII Mask + Injection Guard"]
    B --> C["1. Extractor\n(Gemini / Fallback)"]
    C --> D["2. Prioritizer\n(Critical → Low + Reason)"]
    D --> E["3. Auditor\n(Zero-Hallucination Check)"]
    E --> F["4. Deduper\n(Location-Gated Merge)"]
    F --> G["5. Planner\n(Advisory Suggestions Only)"]
    G --> H[("PostgreSQL\nIncidents & Audit Trail")]
    H --> I["Operator Queue (/)\nConfirm • Edit • Reject"]
```

---

## Key Features

### Core Triage & Verification
- **Multilingual Schema Extraction (`/ingest`):** Single and bulk (up to `50` messages) extraction via Google Gemini (`gemini-3.5-flash-lite`) with strict Zod boundary validation (`language`, `location` nullable, `people_count` nullable, `injuries`, `resources_needed`, `urgency`, `confidence`, `reason`).
- **Ranked Priority Queue (`/`):** Automatically sorts open incidents `Critical → High → Medium → Low`, displaying masked text, extracted tags, confidence score, and a plain-language **`Reason`** on every card.
- **Human-in-the-Loop Verification:** Auto-flags unclear, missing-location, fallback, prank, or prompt-injection reports as **`Needs human verification`** with inline **`Confirm`**, **`Edit`**, and **`Reject`** actions logged to an immutable audit trail.

### Multi-Agent & Resilience
- **5-Stage Modular Pipeline (`/incidents/[id]`):** `Extractor → Prioritizer → Deduper → Planner → Auditor` powered by versioned prompt templates under [`/prompts`](prompts/) with full per-stage latency and payload traces.
- **Location-Gated Deduplication:** Merges duplicate reports of the same incident **only** when explicit location evidence matches; strictly blocked when `location` is `null`.
- **Advisory-Only Resource Suggestions:** Priority-ordered response team and equipment recommendations enforced at both application and database level (`advisory_only = true`).
- **Graceful Fallback Engine:** `8s` timeout, retry, and 3-failure circuit breaker switch seamlessly to deterministic rule-based extraction (`Fallback Active` pill in navbar).

### Bonus / Max-Level Capabilities
- **"Simulate Night" Replay (`/ingest`):** Streams a realistic 10-message cyclone & flood shift at `1x / 2x / 5x` speed into the live queue.
- **Verified-Locations Street Map (`/map`):** Interactive OpenStreetMap slippy-tile view plotting **only** human-verified coordinates (`is_location_verified = true`) and reporting excluded unverified reports.
- **Trust & Hallucination Panel (`/trust`):** Evaluates schema validity, urgency accuracy, and hallucination rate on labelled multilingual & adversarial benchmark cases.
- **Multilingual UI (`EN / HI / BN`) & Voice Input:** Instant English, Hindi, and Bengali UI switch plus browser `SpeechRecognition` voice relay.
- **Security by Design:** Server-only API keys, PII masking (`[PHONE_MASKED_XXXX]`, `[EMAIL_MASKED]`, `[ID_MASKED]`), prompt-injection delimiters, XSS stripping, CSP headers, Argon2id passwords, `HttpOnly` JWT cookies, rotating refresh tokens, CSRF checks, and RBAC.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework & UI** | Next.js 15 (App Router), React 19, TypeScript 5.8, Tailwind CSS v4 |
| **AI & Agents** | Google Gemini (`@google/genai`, `gemini-3.5-flash-lite`) + Deterministic Fallback |
| **Database & ORM** | PostgreSQL 16 + Prisma ORM |
| **Auth & Security** | `jose` (JWT), `argon2` (Argon2id), Zod, CSRF double-submit, CSP headers |
| **Map & i18n** | OpenStreetMap Web Mercator tiles, `EN / HI / BN` dictionaries, Web Speech API |
| **Testing & CI** | Vitest, React Testing Library, Playwright, GitHub Actions |

---

## Quick Start (5 Steps)

> **Prerequisites:** Node.js `20+` (or `22+`/`24+`), npm `10+`, and PostgreSQL `16` (or use Prisma's built-in local Postgres below).

1. **Clone & install dependencies:**
   ```bash
   git clone https://github.com/eshant-here/CrisisSense-AI-Triage.git
   cd CrisisSense-AI-Triage
   npm install
   ```

2. **Create `.env` from template:**
   ```powershell
   Copy-Item .env.example .env   # macOS/Linux: cp .env.example .env
   ```
   Add your `GEMINI_API_KEY` and random `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `PII_HASH_SALT` values inside `.env`.

3. **Start PostgreSQL (zero-install Prisma option or your own Postgres):**
   ```bash
   npx prisma dev -n crisissense -P 5432
   ```
   *(Ensure `DATABASE_URL` and `DIRECT_URL` in `.env` match your running Postgres instance.)*

4. **Generate Prisma client, run migrations & seed data:**
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   npm run db:seed
   ```

5. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open **`http://localhost:3000`** and sign in with a seeded account from [`prisma/seed.ts`](prisma/seed.ts) (e.g., `priya.operator@crisissense.local`, `arjun.supervisor@crisissense.local`, or `meera.auditor@crisissense.local`) or register a new Operator account.

---

## Environment Variables

| Variable | Required | Scope | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | Server | Pooled PostgreSQL connection string |
| `DIRECT_URL` | Yes | Server/CLI | Direct PostgreSQL URL for Prisma migrations |
| `GEMINI_API_KEY` | Yes* | Server only | Google Gemini API key (*falls back to rule engine if unset*) |
| `GEMINI_MODEL_PRIMARY` | No | Server | Primary Gemini model (default: `gemini-3.5-flash-lite`) |
| `GEMINI_MODEL_AUDITOR` | No | Server | Auditor model (default: `gemini-3.5-flash-lite`) |
| `AI_TIMEOUT_MS` | No | Server | Gemini request timeout in ms before fallback (`8000`) |
| `CONFIDENCE_THRESHOLD` | No | Server | Threshold below which human review is required (`0.70`) |
| `JWT_ACCESS_SECRET` | Yes | Server | 32+ char random secret for 15m access JWTs |
| `JWT_REFRESH_SECRET` | Yes | Server | 32+ char random secret for 7d refresh tokens |
| `PII_HASH_SALT` | Yes | Server | Salt for deterministic content/PII hashing |
| `NEXT_PUBLIC_APP_URL` | Yes | Client/Server | Canonical origin (e.g., `http://localhost:3000`) |

---

## Available Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start Next.js development server on `http://localhost:3000` |
| `npm run build` | Build optimized production bundle |
| `npm run start` | Serve production build |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across `src/` and `tests/` |
| `npm test` | Run Vitest unit & API-security test suites |
| `npm run test:e2e` | Run Playwright E2E browser tests |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:migrate` | Apply Prisma migrations |
| `npm run db:seed` | Seed sample users, incidents, and benchmark cases |

---

## Project Structure

```text
├── .github/workflows/ci.yml   # Automated typecheck, lint & Vitest CI
├── prisma/                    # Prisma schema, migrations, and seed data
├── prompts/                   # Modular versioned agent prompts (*.v1.md)
├── src/
│   ├── app/                   # Next.js App Router pages & /api/v1/* routes
│   ├── components/            # Layout shell, UI primitives, modals & map
│   ├── lib/                   # i18n (EN/HI/BN), CSRF helper, Zod validators
│   └── server/                # DB client, security guards, 5-agent pipeline & services
└── tests/
    ├── unit/                  # Auth, security, fallback, deduper, pipeline & UI tests
    └── e2e/                   # Playwright critical operator journeys
```

---

## Engineering Specifications

Full architecture and governance documentation is included in the repository:
- [PRD.md](PRD.md) — Product requirements, personas, and release tiers
- [DESIGN.md](DESIGN.md) — Light/dark color system, typography, components, and WCAG rules
- [ARCHITECTURE.md](ARCHITECTURE.md) — Stack rationale, folder tree, and data flows
- [DATABASE.md](DATABASE.md) — Schema, Mermaid ER diagram, indexes, and RLS rules
- [API.md](API.md) — `/api/v1/*` endpoint contracts and standard errors
- [AUTH_SECURITY.md](AUTH_SECURITY.md) — JWT rotation, RBAC matrix, and OWASP defenses
- [TESTING.md](TESTING.md) — Testing strategy, multilingual cases, and QA checklist
- [SETUP.md](SETUP.md) — Cross-platform setup & troubleshooting guide

---

## Contributing & License

1. Review [AGENTS.md](AGENTS.md) and the source-of-truth specifications before making changes.
2. Ensure `npm run typecheck`, `npm run lint`, and `npm test` pass with zero errors before opening a PR.

**License:** MIT
