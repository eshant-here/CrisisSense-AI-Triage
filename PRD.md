# Product Requirements Document (PRD): CrisisSense — AI Emergency Triage Command Center

> [!CAUTION]
> **Decision-Support Prototype Notice:** CrisisSense is an AI-assisted **decision-support prototype** built for triage workflow simulation and operator augmentation. It is **not** a certified emergency dispatch service and must never replace official emergency numbers (e.g., 112, 100, 101, 108) or human command-room judgment. All outputs are advisory; the system **never auto-dispatches** responders.

---

## 1. Executive Summary & Problem Statement

### Problem Statement
During acute disasters—such as floods, cyclones, landslides, and urban waterlogging—emergency control rooms are overwhelmed within minutes by thousands of unstructured citizen messages arriving from social media, WhatsApp/SMS relays, and helpline intake forms. These messages arrive in **Hindi**, **romanized Bengali**, and **English**, frequently **code-mixed in a single sentence**, filled with typos, slang, emojis, missing or vague locations, duplicate reports from bystanders, and occasional pranks or spam.

Control-room operators working under extreme time pressure must manually read, translate, deduplicate, and prioritize this noise. Critical minutes are lost, genuine life-safety emergencies risk being buried beneath duplicates, and unverified guesses about missing locations can send rescue teams to the wrong place.

### Solution Overview
**CrisisSense** is a 24-hour deployable, AI-powered emergency triage web application that converts raw, noisy, multilingual citizen messages into a **ranked, explainable, and human-verifiable action queue**. Using schema-validated Gemini extraction (backed by a deterministic fallback), strict zero-hallucination rules, PII masking, and human-in-the-loop verification (`Confirm`, `Edit`, `Reject`), CrisisSense helps operators act faster without sacrificing safety or accountability.

---

## 2. Target Users (Personas)

### Persona 1: Priya Sharma — Control-Room Triage Operator (Primary User)
- **Context:** Works 12-hour night shifts in a district disaster management control room during monsoon floods and cyclones. Handles high-velocity message streams across dual monitors or a tablet.
- **Pain Points:** Cannot quickly parse romanized Bengali mixed with Hindi/English; loses track of whether five messages refer to one flooded bridge or five separate streets; worried about acting on an AI guess when location is missing.
- **Needs:** Scannable priority queue (`Critical` → `Low`), one-line plain reason on every card, immediate visibility of missing/uncertain fields (`Needs human verification`), and fast `Confirm` / `Edit` / `Reject` actions.

### Persona 2: Arjun Bose — Shift Supervisor / Resource Coordinator
- **Context:** Leads a team of 4–6 triage operators and coordinates with NDRF, SDRF, fire, medical, and municipal teams.
- **Pain Points:** Needs situational awareness across zones, needs duplicate incidents consolidated without falsely merging unrelated alerts, and wants suggested team/resource allocations without any risk of automated dispatch.
- **Needs:** Priority-ordered advisory team/resource suggestions, verified-only map view of confirmed locations, shift audit trail, and clear indicators when AI degrades to fallback mode.

### Persona 3: Meera Nair — AI Safety & Operations Auditor (Admin / Reviewer)
- **Context:** Responsible for system reliability, data privacy compliance, and post-incident review.
- **Pain Points:** Needs proof that the AI does not fabricate locations or headcounts, handles prompt-injection payloads safely, masks citizen PII, and maintains measurable accuracy on multilingual test cases.
- **Needs:** Versioned agent/prompt trace inspection, Trust & Evaluation panel (accuracy and hallucination rate on labelled test sets), Simulate Night replay controls, and immutable verification audit logs.

---

## 3. Goals & Non-Goals

### Goals
1. **Speed with Explainability:** Convert single or bulk unstructured multilingual messages into a priority-ranked queue with a clear human-readable `reason` on every card.
2. **Zero Hallucination:** Enforce strict schema validation where unknown or absent fields (especially `location`, `people_count`, `injuries`) remain `null` or `unknown`—never guessed or inferred without evidence.
3. **Human-in-the-Loop Safety:** Automatically flag ambiguous, suspicious, prank-like, or low-confidence messages as `Needs human verification`, requiring explicit `Confirm`, `Edit`, or `Reject` operator action.
4. **Resilience Under Failure:** Gracefully degrade to a deterministic rule-based extractor when the Gemini API times out, hits rate limits, or fails.
5. **Security & Privacy by Design:** Protect against prompt injection and XSS, mask citizen PII in standard operator views/logs, keep all API keys server-side, and visibly label the app as a decision-support prototype.
6. **24-Hour Build & Deploy Readiness:** Keep architecture, stack, and scope lean so MVP is deployable within 24 hours with automated tests.

### Non-Goals
1. **No Auto-Dispatch:** CrisisSense will never automatically trigger sirens, dispatch ambulances/boats, or send SMS/calls to field teams.
2. **No Unverified Geocoding:** CrisisSense will never guess coordinates or plot unverified/ambiguous locations on the map.
3. **No Citizen-Facing Public Portal or Payments:** No public self-service ticketing, billing, subscriptions, or payment processing (Stripe/Razorpay are out of scope).
4. **No Replacement for Certified 112/CAD Infrastructure:** It is a triage decision-support prototype, not a full Computer-Aided Dispatch (CAD) or telecom PBX system.

---

## 4. Core Features by Release Tier

### 4.1 MVP (Must-Have — 24-Hour Core)

| ID | Feature | Description |
|---|---|---|
| **MVP-1** | **Prototype Safety Shell & Responsive UI** | Persistent visible disclaimer banner (*"Decision-support prototype — not a real emergency service. Advisory only; never auto-dispatches."*), light/dark theme, mobile-friendly accessible layout (WCAG AA). |
| **MVP-2** | **Operator Auth & Role Access** | Email/password login, signup, logout, and role-based access (`OPERATOR`, `SUPERVISOR`, `AUDITOR`, `ADMIN`) with HTTP-only JWT cookies. |
| **MVP-3** | **Single & Bulk Message Ingestion + Security** | Submit one raw message or bulk paste/JSON/CSV batch in Hindi, romanized Bengali, English, or code-mixed text with typos/emoji. Includes server-side PII masking (phone numbers, emails, govt IDs), prompt-injection isolation, and XSS sanitization. |
| **MVP-4** | **Gemini Schema-Validated Extraction** | Extract strict JSON schema via server-side Gemini call: `language`, `location` (`null` if absent), `people_count` (`null` if unknown), `injuries` (`null` or summary), `resources_needed` (`string[]`), `urgency` (`Critical`, `High`, `Medium`, `Low`), `confidence` (`0.0–1.0`), and `reason`. Unknown stays unknown. |
| **MVP-5** | **Ranked Priority Action Queue** | Live-filterable queue sorted by `Critical → High → Medium → Low` (then verification priority and recency), displaying masked message preview, extracted badges, confidence score, and a visible `reason` on every card. |
| **MVP-6** | **Human Verification Workflow** | Auto-flag unclear, suspicious/prank, missing-location, or low-confidence (`< 0.70`) items as **`Needs human verification`**. Operators can **`Confirm`**, **`Edit`** (correct extracted fields/urgency/location), or **`Reject`** (mark prank/invalid) with an immutable audit record. |
| **MVP-7** | **Graceful AI Fallback (Core Safety)** | Automatic fallback to a deterministic keyword/regex multilingual extractor if Gemini fails or times out, tagging cards as `Fallback Engine` with reduced confidence and mandatory human verification. |

### 4.2 V2 (Should-Have — Advanced Triage Intelligence)

| ID | Feature | Description |
|---|---|---|
| **V2-1** | **5-Agent Modular Pipeline** | Sequential pipeline: `Extractor → Prioritizer → Deduper → Planner → Auditor`, each backed by modular, versioned prompt templates (e.g., `extractor.v1.md`) and recorded per-stage execution traces. |
| **V2-2** | **Location-Gated Deduplication** | `Deduper` merges duplicate reports describing the same incident and increments `duplicate_count`, **strictly forbidden** when `location` evidence is `null`/missing on either report. |
| **V2-3** | **Advisory Team & Resource Suggestions** | `Planner` recommends response teams (e.g., Boat Rescue, Medical Unit, Power Crew) and equipment in priority order as **suggestions only**—explicitly marked advisory, never auto-dispatched. |
| **V2-4** | **Incident Detail & Agent Trace Inspector** | Inspect full pipeline step outputs (`Extractor` through `Auditor`), prompt versions used, raw vs. masked snippet (role-gated), and verification history. |
| **V2-5** | **Shift Audit Log & Role Management** | Searchable audit table of every `Confirm`, `Edit`, `Reject`, and merge decision for supervisors and auditors. |

### 4.3 Later (Nice-to-Have — Bonus / Max Level)

| ID | Feature | Description |
|---|---|---|
| **LATER-1** | **"Simulate Night" Replay Mode** | Replay a curated, realistic flood/cyclone night stream at `1x / 2x / 5x` speed into the live dashboard to test operator flow and pipeline resilience. |
| **LATER-2** | **Trust & Evaluation Panel** | Run evaluation against a labelled multilingual benchmark dataset and display extraction accuracy, urgency F1, and measured hallucination rate (`%` of fabricated fields). |
| **LATER-3** | **Hindi & Bengali UI Localization** | Instant UI language toggle between English (`en`), Hindi (`hi`), and Bengali (`bn`) while keeping extracted citizen text intact. |
| **LATER-4** | **Voice Input Intake** | Browser speech-to-text / audio note transcription for operators relaying radio or helpline voice messages into the intake pipeline. |
| **LATER-5** | **Verified-Locations Incident Map** | Interactive map plotting **only** incidents with verified coordinates (`is_location_verified = true` after human confirmation or exact verified match)—never plotting `null` or unverified guesses. |

---

## 5. Screens Inventory (Source of Truth for `DESIGN.md`)

Every screen listed below must have a layout specification in `DESIGN.md`:

1. **`/login` — Operator Authentication Screen**: Email/password sign-in, signup tab, magic-link/reset trigger, and prototype disclaimer.
2. **`/` — Live Triage Command Queue (Primary Workspace)**: Top command bar, prototype warning banner, summary KPI strip, urgency/status filters, priority queue cards, and quick inline `Confirm` / `Edit` / `Reject` actions.
3. **`/ingest` — Single & Bulk Message Intake Screen**: Single message composer, bulk paste/file upload, voice input trigger (Later), Simulate Night controls (Later), and PII/injection notice.
4. **`/incidents/[id]` — Incident Detail, Edit Verification & Agent Trace View**: Full structured extraction editor, merged duplicate reports list, advisory team/resource suggestions, and 5-agent trace timeline.
5. **`/map` — Verified-Locations Incident Map (Later)**: Map canvas showing verified-only pins alongside an explicit count of unplotted unverified/null-location incidents.
6. **`/trust` — Trust, Evaluation & Prompt Versions Panel (Later)**: Labelled benchmark accuracy, hallucination rate gauge, fallback rate, and active prompt versions.
7. **`/audit` — Audit Log & Governance Screen (V2)**: Immutable verification action log, PII reveal audit, and user role overview.

---

## 6. Non-Negotiables Summary

- **Zero Hallucination:** Strict JSON schema + Auditor check; missing fields remain `null` or `"unknown"`.
- **No Exposed Secrets:** Zero API keys in client bundle, browser storage, or git repository.
- **Prompt Injection & XSS Defense:** Untrusted citizen text wrapped as isolated data blocks; strict HTML escaping / plain-text rendering and CSP headers.
- **PII Masking:** Phone numbers, emails, and ID numbers masked before display and standard logs (e.g., `+91-XXXXXX4321`).
- **Automated Tests:** Unit, API integration, adversarial security/hallucination, and E2E tests.
- **Accessible & Mobile-Friendly:** Keyboard navigable, WCAG AA contrast, responsive down to `360px` mobile screens.
- **Visible Prototype Disclaimer:** Always visible on every page.

---

## 7. Optional Clarifying Questions (For Stakeholder Sign-Off)

To maintain 24-hour build momentum, this PRD establishes clear defaults across all specifications (`DESIGN.md` through `TESTING.md`). Before engineering begins, please confirm up to 5 open product decisions if you wish to customize them:
1. Should masked PII (e.g., citizen phone numbers) allow an audited **"Reveal PII" toggle for Supervisors only**, or remain permanently masked in the prototype? *(Current default: Permanently masked for Operators; audited reveal only for Supervisors/Admins.)*
2. For **Simulate Night** replay data, do you have a specific Indian city/district flood scenario (e.g., Kolkata/Sundarbans + Patna/Gorakhpur) you prefer for the seed corpus? *(Current default: Mixed West Bengal cyclone + Bihar/UP flood corpus.)*
3. Should **OAuth (Google Sign-In)** be enabled in MVP or deferred to V2 alongside Email/Password? *(Current default: Email/Password in MVP; OAuth & Magic Link documented in `AUTH_SECURITY.md` for V2.)*
4. What confidence threshold should auto-trigger **`Needs human verification`**? *(Current default: `< 0.70`, or whenever `location` is `null`, `Fallback Engine` is used, or `Auditor` flags suspicion/prank.)*
5. Will deployment target **Vercel + Supabase** (managed Postgres) or a self-hosted Docker Compose stack? *(Current default: Vercel + Supabase/Neon Postgres with local Docker option in `SETUP.md`.)*
