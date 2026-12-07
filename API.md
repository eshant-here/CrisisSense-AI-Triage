# API Specification (`API.md`): CrisisSense

> [!NOTE]
> Follows REST conventions under `/api/v1`. Every endpoint maps directly to a feature in `PRD.md` and tables in `DATABASE.md` (see Traceability Matrix in Section 6). All JSON fields use `snake_case` matching `DATABASE.md`.

---

## 1. API Versioning, Pagination, Filtering, Sorting & Rate Limits

### Versioning Rules
- **URI Versioning:** All endpoints live under `/api/v1/...`.
- **Backward Compatibility:** Additive optional fields are non-breaking; breaking schema changes increment to `/api/v2/...` and return `Sunset` + `Deprecation: true` headers on `/api/v1` for at least 30 days.

### Pagination, Filtering & Sorting
- **Pagination Query Params:** `page` (default `1`, min `1`), `page_size` (default `20`, max `100`).
- **Response Envelope Metadata:** `{ data: [...], meta: { page, page_size, total_items, total_pages } }`.
- **Filtering:** Resource-specific query params (e.g., `?urgency=Critical,High&verification_status=PENDING_REVIEW&language=hi`).
- **Sorting:** `?sort=urgency_rank:asc,created_at:desc` (validated against an allowlist per endpoint).

### Rate Limits
Returned on every response via `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`:
- Auth endpoints (`/auth/login`, `/auth/register`, `/auth/password-reset/*`): **10 req / min / IP**
- Single Triage (`POST /messages/triage`): **60 req / min / user**
- Bulk Triage (`POST /messages/bulk`): **10 req / min / user** (max `50` messages/request)
- Standard Reads (`GET`): **180 req / min / user**

---

## 2. Standard Error Format (Used Everywhere)

All `4xx` and `5xx` responses return:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Message text cannot be empty.",
    "details": [
      { "field": "text", "issue": "String must contain at least 3 characters" }
    ],
    "request_id": "req_01JFR9K2M8X4Q",
    "timestamp": "2026-12-05T06:00:00.000Z"
  }
}
```

Common status codes: `400` Bad Request, `401` Unauthorized, `403` Forbidden, `404` Not Found, `409` Conflict, `422` Unprocessable Entity, `429` Too Many Requests, `500` Internal Server Error, `503` Service Unavailable.

---

## 3. Health Endpoint

### `GET /api/v1/health`
- **Purpose:** Verify API, PostgreSQL connectivity, and Gemini circuit-breaker status.
- **Auth:** No.
- **Headers:** `Accept: application/json`
- **Success (`200`):**
```json
{
  "data": {
    "status": "ok",
    "database": "connected",
    "ai_engine": "gemini_live",
    "fallback_active": false,
    "prototype_disclaimer": "Decision-support prototype only — not a real emergency service."
  }
}
```
- **Errors:** `503` (`DB_UNAVAILABLE` if Postgres fails).

---

## 4. Authentication Endpoints (`/api/v1/auth`)

### `POST /api/v1/auth/register`
- **Purpose:** Create operator account (`MVP-2`).
- **Auth:** No (defaults new accounts to `OPERATOR`; elevated roles require `ADMIN`).
- **Request Headers:** `Content-Type: application/json`
- **Request Body:**
```json
{
  "email": "priya.operator@crisissense.local",
  "password": "StrongPassword!2026",
  "full_name": "Priya Sharma",
  "preferred_locale": "en"
}
```
- **Success (`201`):** `{ "data": { "user": { "id": "uuid", "email": "priya.operator@crisissense.local", "full_name": "Priya Sharma", "role": "OPERATOR", "preferred_locale": "en" } } }` *(Sets `HttpOnly` access & refresh cookies).*
- **Errors:** `400` (`VALIDATION_ERROR`), `409` (`EMAIL_ALREADY_EXISTS`), `429` (`RATE_LIMITED`).

### `POST /api/v1/auth/login`
- **Purpose:** Authenticate operator and issue JWT cookies (`MVP-2`).
- **Auth:** No.
- **Request Body:** `{ "email": "priya.operator@crisissense.local", "password": "StrongPassword!2026" }`
- **Success (`200`):** `{ "data": { "user": { "id": "uuid", "email": "priya.operator@crisissense.local", "role": "OPERATOR", "preferred_locale": "en" } } }`
- **Errors:** `400` (`VALIDATION_ERROR`), `401` (`INVALID_CREDENTIALS`), `403` (`ACCOUNT_DISABLED`), `429` (`RATE_LIMITED`).

### `POST /api/v1/auth/refresh`
- **Purpose:** Rotate refresh token and mint fresh 15m access cookie (`MVP-2`).
- **Auth:** Yes (Refresh Cookie).
- **Success (`200`):** `{ "data": { "refreshed": true } }`
- **Errors:** `401` (`REFRESH_TOKEN_INVALID`, `REFRESH_TOKEN_REUSED`).

### `POST /api/v1/auth/logout`
- **Purpose:** Revoke active refresh token and clear cookies (`MVP-2`).
- **Auth:** Yes (Any authenticated role).
- **Headers:** `X-CSRF-Token: <token>`
- **Success (`200`):** `{ "data": { "logged_out": true } }`
- **Errors:** `401` (`UNAUTHORIZED`), `403` (`CSRF_INVALID`).

### `POST /api/v1/auth/password-reset/request` & `POST /api/v1/auth/password-reset/confirm`
- **Purpose:** Send reset/magic token via email wrapper (`request`) and set new Argon2id password (`confirm`).
- **Auth:** No.
- **Success (`200`):** `{ "data": { "message": "If the account exists, reset instructions have been sent." } }` (always generic to prevent email enumeration).
- **Errors:** `400` (`VALIDATION_ERROR`), `429` (`RATE_LIMITED`).

### `GET /api/v1/auth/me`
- **Purpose:** Return currently authenticated user profile (`MVP-2`).
- **Auth:** Yes (Any authenticated role).
- **Success (`200`):** `{ "data": { "id": "uuid", "email": "...", "full_name": "...", "role": "OPERATOR", "preferred_locale": "en" } }`
- **Errors:** `401` (`UNAUTHORIZED`).

---

## 5. Messages & Triage Intake (`/api/v1/messages`)

### `POST /api/v1/messages/triage`
- **Purpose:** Ingest one raw citizen message, mask PII, guard prompt injection, run Gemini/Fallback pipeline, and create/merge incident (`MVP-3`, `MVP-4`, `MVP-7`, `V2-1`, `V2-2`, `V2-3`).
- **Auth:** Yes (`OPERATOR`, `SUPERVISOR`, `ADMIN`).
- **Headers:** `Content-Type: application/json`, `X-CSRF-Token: <token>`
- **Request Body:**
```json
{
  "text": "Sector 5 Salt Lake pani bhar gaya hai 4 log stranded phone +919876543210",
  "source_channel": "MANUAL"
}
```
- **Success (`201`):**
```json
{
  "data": {
    "raw_message_id": "uuid",
    "incident_id": "uuid",
    "short_code": "CS-1042",
    "merged_into_existing": false,
    "masked_text": "Sector 5 Salt Lake pani bhar gaya hai 4 log stranded phone [PHONE_MASKED_3210]",
    "extraction": {
      "language": "hi-en-mixed",
      "location": "Sector 5, Salt Lake",
      "people_count": 4,
      "injuries": null,
      "resources_needed": ["rescue_boat"],
      "urgency": "Critical",
      "confidence": 0.91,
      "reason": "Four people stranded in rising floodwater at an identified location."
    },
    "needs_human_verification": false,
    "is_fallback": false
  }
}
```
- **Errors:** `400` (`VALIDATION_ERROR`), `401` (`UNAUTHORIZED`), `403` (`FORBIDDEN`), `422` (`UNPROCESSABLE_MESSAGE`), `429` (`RATE_LIMITED`), `500` (`INTERNAL_ERROR`).

### `POST /api/v1/messages/bulk`
- **Purpose:** Ingest up to `50` messages in one batch (`MVP-3`, `MVP-4`).
- **Auth:** Yes (`OPERATOR`, `SUPERVISOR`, `ADMIN`).
- **Request Body:** `{ "messages": [ { "text": "..." }, { "text": "..." } ], "source_channel": "BULK" }`
- **Success (`201`):** `{ "data": { "batch_id": "uuid", "total": 2, "succeeded": 2, "failed": 0, "results": [ ... ] } }`
- **Errors:** `400` (`BATCH_LIMIT_EXCEEDED`), `401`, `403`, `429`.

### `GET /api/v1/messages`
- **Purpose:** List masked raw ingested messages with optional `incident_id` or `batch_id` filter (`MVP-3`).
- **Auth:** Yes (Any authenticated role).
- **Success (`200`):** Paginated list of `raw_messages` (always returning `masked_text`, never `raw_text_encrypted`).
- **Errors:** `401`, `400`.

---

## 6. Incidents Priority Queue (`/api/v1/incidents`)

### `GET /api/v1/incidents`
- **Purpose:** Fetch ranked priority queue (`Critical → High → Medium → Low`) with filters (`MVP-5`).
- **Auth:** Yes (Any authenticated role).
- **Query Params:** `urgency`, `verification_status`, `needs_human_verification`, `status`, `search`, `page`, `page_size`, `sort`.
- **Success (`200`):**
```json
{
  "data": [
    {
      "id": "uuid",
      "short_code": "CS-1003",
      "urgency": "Critical",
      "status": "OPEN",
      "verification_status": "PENDING_REVIEW",
      "needs_human_verification": true,
      "detected_language": "hi-en-mixed",
      "location_raw": null,
      "location_verified": null,
      "is_location_verified": false,
      "people_count": 2,
      "injuries_summary": "Breathing difficulty reported",
      "resources_needed": ["medical_unit"],
      "confidence": 0.62,
      "reason": "Medical distress reported, but location is missing — needs human verification.",
      "duplicate_count": 1,
      "is_fallback_generated": false,
      "latest_masked_text": "Please help pani ghar ke andar aa gaya dadi ko saans lene me dikkat [PHONE_MASKED_3210]",
      "created_at": "2026-12-05T05:40:00.000Z"
    }
  ],
  "meta": { "page": 1, "page_size": 20, "total_items": 5, "total_pages": 1 }
}
```
- **Errors:** `400`, `401`.

### `GET /api/v1/incidents/:id`
- **Purpose:** Fetch single incident detail, linked masked messages, advisory suggestions, and verification summary (`MVP-5`, `V2-4`).
- **Auth:** Yes (Any authenticated role).
- **Success (`200`):** Full incident object + `messages[]` + `suggestions[]` + `verification_history[]`.
- **Errors:** `401`, `404` (`INCIDENT_NOT_FOUND`).

### `POST /api/v1/incidents/:id/verify`
- **Purpose:** Execute human `CONFIRM`, `EDIT`, or `REJECT` action and write immutable `verification_actions` row (`MVP-6`).
- **Auth:** Yes (`OPERATOR`, `SUPERVISOR`, `ADMIN`; `AUDITOR` is read-only -> `403`).
- **Request Body:**
```json
{
  "action_type": "EDIT",
  "edits": {
    "urgency": "Critical",
    "location_verified": "Ward 14, Dum Dum Park, Kolkata",
    "latitude": 22.6167,
    "longitude": 88.4143,
    "people_count": 3
  },
  "operator_note": "Caller confirmed exact street via helpline callback."
}
```
- **Success (`200`):** `{ "data": { "incident": { ... }, "verification_action_id": "uuid" } }`
- **Errors:** `400` (`VALIDATION_ERROR`), `401`, `403` (`FORBIDDEN`), `404` (`INCIDENT_NOT_FOUND`), `409` (`ALREADY_REJECTED`).

### `DELETE /api/v1/incidents/:id`
- **Purpose:** Soft-delete an incident (`deleted_at = NOW()`).
- **Auth:** Yes (`SUPERVISOR`, `ADMIN`).
- **Success (`200`):** `{ "data": { "id": "uuid", "deleted": true } }`
- **Errors:** `401`, `403`, `404`.

### `GET /api/v1/incidents/:id/traces` & `GET /api/v1/incidents/:id/suggestions`
- **Purpose:** Retrieve 5-agent pipeline traces (`V2-1`, `V2-4`) and advisory-only team/resource suggestions (`V2-3`).
- **Auth:** Yes (Any authenticated role).
- **Success (`200`):** Array of `agent_traces` or `resource_suggestions` (every suggestion includes `"advisory_only": true`).
- **Errors:** `401`, `404`.

---

## 7. Map, Replay, Trust & Audit Endpoints

### `GET /api/v1/map/incidents`
- **Purpose:** Return **only** incidents where `is_location_verified = true` plus count of excluded unverified incidents (`LATER-5`).
- **Auth:** Yes (Any authenticated role).
- **Success (`200`):** `{ "data": { "plotted_incidents": [ ... ], "excluded_unverified_count": 12 } }`
- **Errors:** `401`.

### `POST /api/v1/replay/sessions`, `POST /api/v1/replay/sessions/:id/step`, `GET /api/v1/replay/sessions/:id`
- **Purpose:** Create, advance, and inspect "Simulate Night" replay sessions (`LATER-1`).
- **Auth:** Yes (`OPERATOR`, `SUPERVISOR`, `ADMIN`).
- **Success (`200`/`201`):** Session state + newly ingested replay incident summaries.
- **Errors:** `401`, `403`, `404`, `409` (`SESSION_COMPLETED`).

### `GET /api/v1/trust/metrics` & `POST /api/v1/trust/evaluate`
- **Purpose:** Fetch latest evaluation metrics (accuracy, hallucination rate, fallback rate) or trigger a benchmark run (`LATER-2`).
- **Auth:** `GET` = Any authenticated role; `POST` = `SUPERVISOR`, `AUDITOR`, `ADMIN`.
- **Success (`200`/`201`):** Latest `evaluation_runs` summary + active `/prompts/*.md` versions.
- **Errors:** `401`, `403`, `429`.

### `GET /api/v1/audit-logs`
- **Purpose:** Paginated, filterable verification action audit table (`V2-5`).
- **Auth:** Yes (`SUPERVISOR`, `AUDITOR`, `ADMIN`).
- **Success (`200`):** Paginated list from `verification_actions` joined with `users.full_name` and `incidents.short_code`.
- **Errors:** `401`, `403`.

### `GET /api/v1/messages/:id/reveal`
- **Purpose:** Decrypt `raw_text_encrypted` for audited inspection without exposing unmasked PII to standard Operators (`AUTH_SECURITY.md`).
- **Auth:** Yes (`SUPERVISOR`, `AUDITOR`, `ADMIN`).
- **Success (`200`):** `{ "data": { "id": "uuid", "masked_text": "...", "unmasked_text": "...", "pii_detected": true, "encrypted_original_available": true } }`
- **Errors:** `400`, `401`, `403`, `404`.

### `GET /api/v1/admin/users` & `PATCH /api/v1/admin/users/:id`
- **Purpose:** List control-room users and manage roles (`OPERATOR`, `SUPERVISOR`, `AUDITOR`, `ADMIN`) or account active state (`AUTH_SECURITY.md`).
- **Auth:** Yes (`ADMIN` only; `PATCH` requires `X-CSRF-Token`).
- **Errors:** `400`, `401`, `403`, `404`, `409` (`SELF_MODIFICATION_FORBIDDEN`).

---

## 8. PRD & Database Traceability Matrix

| Endpoint Group | PRD Feature | Database Table(s) | Notes / Flags |
|---|---|---|---|
| `/health` | `MVP-1`, `MVP-7` | None (DB ping only) | **Flagged:** Stateless health check; does not map to a dedicated table. |
| `/auth/*` | `MVP-2` | `users`, `refresh_tokens` | Password reset tokens can be stored via signed short-lived JWT or `refresh_tokens`—flagged for `AUTH_SECURITY.md`. |
| `/messages/triage`, `/bulk`, `GET /messages` | `MVP-3`, `MVP-4`, `MVP-7` | `raw_messages`, `triage_extractions`, `agent_traces`, `incidents`, `resource_suggestions` | Full vertical triage slice. |
| `/incidents`, `/incidents/:id`, `/verify`, `DELETE` | `MVP-5`, `MVP-6` | `incidents`, `verification_actions`, `raw_messages` | Core queue & HITL loop. |
| `/incidents/:id/traces`, `/suggestions` | `V2-1`, `V2-3`, `V2-4` | `agent_traces`, `resource_suggestions` | Advisory-only enforced. |
| `/map/incidents` | `LATER-5` | `incidents` | Strictly filters `is_location_verified = true`. |
| `/replay/sessions/*` | `LATER-1` | `replay_sessions`, `raw_messages`, `incidents` | Uses seeded corpus. |
| `/trust/*` | `LATER-2` | `benchmark_cases`, `evaluation_runs` | Evaluates hallucination & accuracy. |
| `/audit-logs` | `V2-5` | `verification_actions`, `users`, `incidents` | Immutable audit history. |
