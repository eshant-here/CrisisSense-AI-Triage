<div align="center">

# 🚨 CrisisSense — AI Emergency Triage Command Center

**Turn chaotic, code-mixed Hindi, romanized Bengali, and English disaster messages into a ranked, explainable, and human-verifiable action queue in seconds.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel_Production-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://crisis-sense-ai-triage.vercel.app)
[![Next.js 15](https://img.shields.io/badge/Next.js-15_App_Router-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8_Strict-1D4ED8?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_16-Prisma_ORM-0F766E?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.prisma.io/)
[![Google Gemini](https://img.shields.io/badge/Gemini-3.5_Flash_Lite-2563EB?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)
[![Tests](https://img.shields.io/badge/Vitest-74%2F74_Passing-15803D?style=for-the-badge&logo=vitest&logoColor=white)](TESTING.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-B45309?style=for-the-badge)](LICENSE)

[🌐 Live Demo](https://crisis-sense-ai-triage.vercel.app) • [Quick Start](#-quick-start-5-steps) • [Architecture & Pipeline](#-architecture--triage-pipeline) • [What Makes It Unique](#-what-makes-crisissense-unique) • [Safety & Security](#-non-negotiable-safety-guarantees) • [Specs](PRD.md)

</div>

---

> [!CAUTION]
> **Decision-Support Prototype Notice:** CrisisSense is an AI-assisted **decision-support prototype**, **not** a certified emergency dispatch service. It **never auto-dispatches** responders and must never replace official emergency numbers (`112`, `100`, `101`, `108`).

---

## 🎯 The Problem & Our Approach

During floods and cyclones, disaster control rooms are hit by thousands of unstructured citizen messages in **Hindi**, **romanized Bengali**, and **English**—often mixed in one sentence with typos, emojis, missing locations, duplicate bystander reports, and occasional pranks.

CrisisSense transforms that noise into calm, accountable action under three strict rules:
1. **Unknown stays unknown (`null`)** — never guesses or fabricates a missing street or headcount.
2. **Human-in-the-loop accountability** — unclear, missing-location, prank, fallback, or prompt-injection reports auto-flag as **`Needs human verification`** (`Confirm` / `Edit` / `Reject`).
3. **Resilient by design** — if Gemini times out or hits rate limits, a circuit breaker routes smoothly to a deterministic multilingual fallback engine with zero downtime.

---

## 🎨 Architecture & Triage Pipeline

```mermaid
flowchart LR
    A["📩 Citizen Messages<br/>(Hindi • Romanized Bengali • English)"] --> B["🛡️ Security Gate<br/>XSS Strip • PII Mask • Injection Guard"]
    B --> C["🧠 1. Extractor<br/>Gemini 3.5 / Fallback Engine"]
    C --> D["⚡ 2. Prioritizer<br/>Critical → Low + Plain Reason"]
    D --> E["🔍 3. Auditor<br/>Zero-Hallucination & Prank Gate"]
    E --> F["🔗 4. Deduper<br/>Location-Gated Merge Only"]
    F --> G["🚒 5. Planner<br/>Advisory Teams Only (No Auto-Dispatch)"]
    G --> H[("🗄️ PostgreSQL<br/>Incidents • Traces • Audit Log")]
    H --> I["🖥️ Command Queue (/)<br/>Confirm • Edit • Reject • SITREP"]

    classDef intake fill:#1E3A8A,stroke:#3B82F6,stroke-width:2px,color:#F8FAFC;
    classDef security fill:#7C2D12,stroke:#F59E0B,stroke-width:2px,color:#FEF3C7;
    classDef ai fill:#1E40AF,stroke:#60A5FA,stroke-width:2px,color:#F8FAFC;
    classDef critical fill:#7F1D1D,stroke:#EF4444,stroke-width:2px,color:#FEE2E2;
    classDef safe fill:#14532D,stroke:#22C55E,stroke-width:2px,color:#DCFCE7;
    classDef db fill:#0F172A,stroke:#94A3B8,stroke-width:2px,color:#F8FAFC;

    class A intake;
    class B,E security;
    class C,F ai;
    class D critical;
    class G,I safe;
    class H db;
```

---

## 🌟 What Makes CrisisSense Unique

| Differentiator | How It Helps Under Pressure | Where |
|---|---|---|
| **📋 1-Click Shift Handover SITREP** | Generates a zero-PII briefing separating **Verified Action Items** from **Missing-Location Holdouts** (`ADVISORY ONLY`) ready for radio/commander relay | [`/` Queue](src/components/triage/SitrepModal.tsx) |
| **⌨️ Keyboard-First Rapid Triage** | Operators scan and verify without touching the mouse (`J` / `K` navigate, `C` Confirm, `E` Edit) | [`/` Queue](src/app/page.tsx) |
| **📞 EN / HI / BN Callback Scripts** | Auto-generates a copyable multilingual verification script inside the Edit modal to confirm missing locations on a callback | [Edit Modal](src/components/incident/EditIncidentModal.tsx) |
| **🧪 1-Click Judge Stress-Test Deck** | Instant demo buttons for code-mixed PII, Bengali live wires, null-location checks, duplicate merges, prompt injections, and pranks | [`/ingest`](src/app/(dashboard)/ingest/page.tsx) |
| **🌤️ 3-Day Weather Corroboration** | Checks past 72h Open-Meteo rainfall & wind for grounded locations to boost severity or flag dry-weather anomalies | [Weather](src/server/integrations/weather.ts) |
| **🗺️ Satellite + 1–2 km Rescue Radar** | Verified-only map with **Street (OSM) / Satellite (Esri) / NASA Daily** layers, `1–2 km` radius rings, & nearby shelters/incidents (`<= 2 km`) | [`/map`](src/app/(dashboard)/map/page.tsx) |
| **📊 Trust & Hallucination Panel** | Evaluates schema validity, urgency accuracy, and **0% hallucination rate** across labelled multilingual & adversarial cases + versioned prompts | [`/trust`](src/app/(dashboard)/trust/page.tsx) |

---

## 🔬 Live Input → Output Example

**Raw Citizen Report:**
> `"Dada Ballygunge Phari kache jol jome geche 5 jon roof e atke ache, ekjon er mathay chot legeche +919831122334"`

**CrisisSense Output (PII Masked + Schema Validated):**
```json
{
  "masked_text": "Dada Ballygunge Phari kache jol jome geche 5 jon roof e atke ache, ekjon er mathay chot legeche [PHONE_MASKED_3344]",
  "language": "bn-latn",
  "location": "Ballygunge Phari",
  "people_count": 5,
  "injuries": "Head injury to one person",
  "urgency": "High",
  "confidence": 0.9,
  "reason": "Five people are trapped on a roof due to flooding with one person having a head injury.",
  "advisory_only": true
}
```

---

## 🛡️ Non-Negotiable Safety Guarantees

- **Zero Hallucination:** Missing `location` or `people_count` stays `null`; Auditor clears any ungrounded place name before saving or deduplicating.
- **Location-Gated Deduplication:** `Deduper` merges matching incidents **only** when explicit location evidence exists on both reports (`null` never merges).
- **Prompt Injection & XSS Defense:** Untrusted citizen text is HTML-stripped, checked for adversarial directives, wrapped in `<UNTRUSTED_CITIZEN_MESSAGE>`, and guarded by strict CSP headers.
- **PII Masking & RBAC:** Phone numbers, emails, and 12-digit IDs are masked (`[PHONE_MASKED_XXXX]`, `[EMAIL_MASKED]`, `[ID_MASKED]`); Argon2id + `HttpOnly` JWT cookies, rotating refresh tokens, CSRF double-submit, and sliding-window rate limits protect every route.
- **Multilingual & Accessible UI:** Light/Dark control-room theme, `EN / HI / BN` instant UI translation, browser Voice Relay (`hi-IN`, `bn-IN`, `en-IN`), and **"Simulate Night"** (`1x / 2x / 5x`) replay.

---

## 🚀 Quick Start (5 Steps)

> **Prerequisites:** Node.js `20+` (`20/22/24`), npm `10+`, and PostgreSQL `16` (or Prisma's built-in local Postgres).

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

3. **Start local PostgreSQL (zero-install Prisma Postgres or your own Postgres):**
   ```bash
   npx prisma dev -n crisissense -P 5432
   ```

4. **Generate Prisma client, run migrations & seed sample data:**
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   npm run db:seed
   ```

5. **Launch CrisisSense:**
   ```bash
   npm run dev
   ```
   Open **`http://localhost:3000`** and sign in with a seeded account from [`prisma/seed.ts`](prisma/seed.ts) (`priya.operator@crisissense.local`, `arjun.supervisor@crisissense.local`, or `meera.auditor@crisissense.local`) or register an Operator account.

---

<details>
<summary><strong>⚙️ Environment Variables, Scripts & Project Structure</strong></summary>

### Environment Variables

| Variable | Required | Scope | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | Server | Pooled PostgreSQL connection string |
| `DIRECT_URL` | Yes | Server/CLI | Direct PostgreSQL URL for Prisma migrations |
| `GEMINI_API_KEY` | Yes* | Server only | Google Gemini API key (*uses deterministic fallback if unset*) |
| `GEMINI_MODEL_PRIMARY` | No | Server | Primary model (`gemini-3.5-flash-lite`) |
| `GEMINI_MODEL_AUDITOR` | No | Server | Auditor model (`gemini-3.5-flash-lite`) |
| `AI_TIMEOUT_MS` | No | Server | Timeout in ms before fallback triggers (`8000`) |
| `CONFIDENCE_THRESHOLD` | No | Server | Threshold below which human review is required (`0.70`) |
| `JWT_ACCESS_SECRET` | Yes | Server | 32+ char random secret for 15m access JWTs |
| `JWT_REFRESH_SECRET` | Yes | Server | 32+ char random secret for 7d refresh tokens |
| `PII_HASH_SALT` | Yes | Server | Salt for deterministic content/PII hashing |
| `NEXT_PUBLIC_APP_URL` | Yes | Client/Server | Canonical origin (`http://localhost:3000`) |

### Available Scripts

- `npm run dev` — Start development server (`http://localhost:3000`)
- `npm run build` / `npm run start` — Build & serve production bundle
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm run lint` — ESLint across `src/` and `tests/`
- `npm test` — Run all Vitest unit & API-security suites (`15` files, `74` tests)
- `npm run test:e2e` — Run Playwright E2E browser tests
- `npm run db:generate` / `npm run db:migrate` / `npm run db:seed` — Prisma workflows

### Folder Structure

```text
├── .github/workflows/ci.yml   # Automated typecheck, lint & Vitest CI
├── prisma/                    # Prisma schema, migrations, and seed data
├── prompts/                   # Modular versioned agent prompts (*.v1.md)
├── src/
│   ├── app/                   # Next.js App Router pages & /api/v1/* routes
│   ├── components/            # Layout shell, UI primitives, SITREP, Edit modal & OSM map
│   ├── lib/                   # i18n (EN/HI/BN), CSRF helper, Zod validators
│   └── server/                # DB client, security guards, 5-agent pipeline & services
└── tests/
    ├── unit/                  # Auth, security, fallback, deduper, pipeline & UI tests
    └── e2e/                   # Playwright critical operator journeys
```

</details>

<details>
<summary><strong>📚 Engineering Specifications Suite</strong></summary>

- [PRD.md](PRD.md) — Product requirements, personas, and MVP/V2/Later tiers
- [DESIGN.md](DESIGN.md) — Light/dark HEX tokens, typography, component states, and WCAG AA rules
- [ARCHITECTURE.md](ARCHITECTURE.md) — Tech stack rationale, folder tree, and data flows
- [DATABASE.md](DATABASE.md) — PostgreSQL schema, Mermaid ER diagram, indexes, and RLS rules
- [API.md](API.md) — `/api/v1/*` endpoint contracts, rate limits, and standard errors
- [AUTH_SECURITY.md](AUTH_SECURITY.md) — JWT rotation, RBAC matrix, and OWASP defenses
- [INTEGRATIONS.md](INTEGRATIONS.md) — Server-side wrappers for Gemini, storage, email, and geocoding
- [TESTING.md](TESTING.md) — Test matrix, coverage targets, and manual QA checklist
- [SETUP.md](SETUP.md) — Cross-platform setup & troubleshooting guide
- [AGENTS.md](AGENTS.md) — AI coding assistant rulebook

</details>

---

## 🤝 Contributing & License

1. Review [AGENTS.md](AGENTS.md) and the specification documents before making changes.
2. Verify `npm run typecheck`, `npm run lint`, and `npm test` pass with zero errors before opening a PR.

Licensed under the **[MIT License](LICENSE)**.
