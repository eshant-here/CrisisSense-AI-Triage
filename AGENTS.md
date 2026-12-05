# AGENTS.md — AI Coding Assistant Rulebook

## Project Summary
CrisisSense is an AI-powered emergency triage decision-support prototype for disaster control rooms.
It ingests noisy Hindi, romanized Bengali, and English citizen messages (often code-mixed with typos and emoji).
It turns messages into a ranked, explainable, schema-validated action queue (`Critical` to `Low`).
Uncertain, suspicious, or missing-location reports require human verification (`Confirm` / `Edit` / `Reject`).
It never hallucinates missing fields, never auto-dispatches teams, and degrades safely if Gemini fails.

## Source-of-Truth Priority Order
1. `PRD.md` — Product scope, personas, features, and non-negotiables
2. `DESIGN.md` — Exact light/dark HEX palette, typography, components, layouts, accessibility
3. `ARCHITECTURE.md` — Tech stack, folder tree, data flow, state, and env variables
4. `DATABASE.md` — Schema, constraints, indexes, RLS, and migrations
5. `API.md` — Endpoint contracts, standard errors, auth roles, and rate limits

## DO Rules
- Follow the exact folder and file structure in `ARCHITECTURE.md`.
- Reuse existing UI primitives in `src/components/ui/` and strict tokens in `DESIGN.md`.
- Write small, focused, single-purpose TypeScript functions with Zod validation at boundaries.
- Add concise comments explaining **why** for security guards, dedup gates, and fallback logic.
- Handle loading, empty, degraded-AI, and error states on every screen and API call.
- Mask citizen PII and strip XSS/HTML before storing display text or returning API responses.
- Keep the visible decision-support prototype disclaimer on every layout.

## DO NOT Rules
- Do NOT change the tech stack (Next.js 15, TypeScript, Tailwind, Prisma, PostgreSQL, Gemini).
- Do NOT add new libraries, colors, or fonts outside `ARCHITECTURE.md` and `DESIGN.md` without asking.
- Do NOT modify the database schema without updating `DATABASE.md` and generating a migration.
- Do NOT delete or rewrite working code or tests unless explicitly requested.
- Do NOT hardcode secrets, API keys, passwords, or Gemini keys in code or client bundles.
- Do NOT merge duplicate incidents when `location` evidence is `null` or missing.
- Do NOT auto-dispatch emergency teams or plot unverified locations on `/map`.

## Workflow
1. **Plan first:** State which files you will touch and confirm alignment with the feature spec in `FEATURES.md`.
2. **Code cleanly:** Implement one vertical slice or feature at a time, updating `PLAN.md` checkboxes as tasks finish.
3. **Verify:** Run `npm run typecheck`, `npm run lint`, and relevant Vitest/Playwright tests.
4. **Summarize:** Explain what changed, which files were updated, and test results in a short summary.

## Conflict Rule
- If any user request conflicts with `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `DATABASE.md`, or `API.md`, **stop and ask the user before proceeding**.
