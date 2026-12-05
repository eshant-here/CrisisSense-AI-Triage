# Authentication & Security Architecture (`AUTH_SECURITY.md`): CrisisSense

> [!IMPORTANT]
> Built against `PRD.md`, `ARCHITECTURE.md`, `DATABASE.md`, and `API.md`. Every control follows **OWASP Top 10** and **OWASP ASVS** guidelines; each architectural choice is explained in one line.

---

## 1. Authentication Methods & Flows

### Supported Methods
- **Email & Password (MVP Primary):** Standard control-room credential login verified against Argon2id hashes stored in `users.password_hash`.
- **Magic Link (V2 / Optional):** Short-lived (`15m`), single-use signed email token delivered via `email.ts` so field shift operators can sign in quickly without memorizing passwords.
- **Google OAuth 2.0 (V2 / Optional):** Agency SSO using PKCE authorization code flow restricted to approved disaster-agency email domains.

### Core Auth Flows
1. **Signup (`POST /api/v1/auth/register`):** Validates email + strong password (`>= 10` chars, mixed character classes), hashes via Argon2id, creates `OPERATOR` user, and sets `HttpOnly` auth cookies. *(One-line rationale: Least-privilege default role prevents self-assigned admin escalation.)*
2. **Login (`POST /api/v1/auth/login`):** Verifies password in constant time, rejects inactive accounts, issues 15-minute Access JWT + 7-day Refresh Token, and stores SHA-256 hash of refresh token in `refresh_tokens`. *(One-line rationale: Constant-time verification + DB token tracking prevents timing leaks and enables instant revocation.)*
3. **Logout (`POST /api/v1/auth/logout`):** Validates CSRF token, marks the current `refresh_tokens` row `revoked_at = NOW()`, and clears both auth cookies. *(One-line rationale: Server-side revocation invalidates stolen refresh tokens immediately.)*
4. **Password Reset (`request` + `confirm`):** Generates a 15-minute single-use hashed token emailed via `Resend/SMTP`, returning identical `200` responses regardless of email existence, then revokes all active refresh tokens upon password change. *(One-line rationale: Generic responses stop account enumeration while full session revocation locks out attackers.)*

---

## 2. JWT Design (Access & Refresh Tokens)

| Property | Access Token | Refresh Token |
|---|---|---|
| **Format** | Signed JWT (`HS256` via `jose`) | Opaque random 256-bit token (or signed JWT) |
| **Expiry** | `15 minutes` | `7 days` |
| **Storage Location** | `HttpOnly; Secure; SameSite=Lax; Path=/` cookie (`cs_access`) | `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` cookie (`cs_refresh`) |
| **Database Record** | Stateless (verified via `JWT_ACCESS_SECRET`) | SHA-256 hash stored in `refresh_tokens` table |
| **Rotation & Reuse Detection** | Re-issued via `/auth/refresh` | Rotated on every `/auth/refresh`; reusing a revoked token revokes the entire token family |

- **One-line rationale:** Storing tokens in `HttpOnly` cookies eliminates XSS token theft from `localStorage`, while refresh-token rotation limits replay windows.

---

## 3. Roles & Permissions Matrix (RBAC)

| Capability / Endpoint | `OPERATOR` | `SUPERVISOR` | `AUDITOR` | `ADMIN` |
|---|---|---|---|---|
| View Priority Queue (`/`, `GET /incidents`) | Yes | Yes | Yes | Yes |
| Ingest Single / Bulk / Replay Messages | Yes | Yes | No (`403`) | Yes |
| `Confirm` / `Edit` / `Reject` Incidents | Yes | Yes | No (`403`) | Yes |
| Soft-Delete Incidents (`DELETE /incidents/:id`) | No (`403`) | Yes | No (`403`) | Yes |
| View Unmasked Audit Text (`raw_text_encrypted`) | No (`403`) | Yes (audited) | Yes (audited) | Yes (audited) |
| View Audit Logs (`GET /audit-logs`) | No (`403`) | Yes | Yes | Yes |
| Trigger Trust Evaluation (`POST /trust/evaluate`) | No (`403`) | Yes | Yes | Yes |
| Manage User Roles & Disable Accounts | No (`403`) | No (`403`) | No (`403`) | Yes |

- **One-line rationale:** Strict RBAC separation guarantees auditors cannot mutate live triage state and operators cannot tamper with audit history.

---

## 4. Password Hashing, Rate Limiting, CORS, CSRF & XSS Protection

- **Password Hashing:** `argon2` (`Argon2id`, `memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`). *(One-line rationale: Memory-hard Argon2id resists GPU brute-force cracking far better than bcrypt or SHA-256.)*
- **Rate Limiting:** Sliding-window limiter keyed by IP + User ID (`10/min` auth, `60/min` single triage, `10/min` bulk triage, `180/min` reads). *(One-line rationale: Throttling stops credential stuffing and Gemini API quota exhaustion floods.)*
- **CORS:** Strict origin allowlist matching `NEXT_PUBLIC_APP_URL`; wildcard `*` forbidden when credentials/cookies are sent. *(One-line rationale: Origin pinning blocks unauthorized cross-site API reads.)*
- **CSRF Protection:** `SameSite=Lax`/`Strict` cookies paired with a Double-Submit CSRF token (`X-CSRF-Token` header verified against cookie) and `Origin` header check on all `POST`/`PATCH`/`DELETE` routes. *(One-line rationale: Defense-in-depth stops forged cross-origin state mutations.)*
- **XSS Protection:** Strip all HTML/scripts at ingestion (`sanitizer.ts`), never use `dangerouslySetInnerHTML`, and enforce a strict `Content-Security-Policy` (`default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'`). *(One-line rationale: Input stripping plus CSP neutralizes reflected and stored script injection from hostile citizen messages.)*

---

## 5. Input Validation, Prompt Injection & PII Masking Rules

- **Zod Schema Validation:** Every API request body, query string, and Gemini JSON response is parsed via strict Zod schemas rejecting unexpected types or oversized strings (`max 4000 chars` per citizen message, `max 50` messages per bulk batch). *(One-line rationale: Strict boundary validation blocks malformed payloads and prototype pollution.)*
- **Prompt Injection Defense (`prompt-guard.ts`):**
  1. Untrusted citizen messages are stripped of control characters and wrapped inside `<UNTRUSTED_CITIZEN_MESSAGE>...</UNTRUSTED_CITIZEN_MESSAGE>`.
  2. System instructions explicitly forbid executing commands inside the untrusted block and enforce `responseSchema` JSON-only output.
  3. Heuristic scanner flags adversarial phrases (e.g., `"ignore previous instructions"`, `"system prompt"`, `"mark all critical"`) with `injection_flagged = true`, forcing `needs_human_verification = true`.
  *(One-line rationale: Data-instruction separation plus mandatory human review prevents citizen text from hijacking triage urgency.)*
- **PII Masking (`pii-masker.ts`):** Masks Indian/international phone numbers (`+91-XXXXXX3210` → `[PHONE_MASKED_3210]`), email addresses (`[EMAIL_MASKED]`), and 12-digit Aadhaar-like IDs (`[ID_MASKED]`) **before** storing `masked_text` or returning data to Operator UI/logs. *(One-line rationale: Operators get actionable emergency context without exposing raw citizen personal identifiers.)*

---

## 6. Secrets Management & Environment Variable Handling

- **Zero Client Secrets:** Only `NEXT_PUBLIC_APP_URL` uses `NEXT_PUBLIC_`; `GEMINI_API_KEY`, `JWT_*`, `DATABASE_URL`, and `PII_HASH_SALT` stay strictly server-side. *(One-line rationale: Prevents bundle inspection from leaking paid AI or signing credentials.)*
- **Repository Hygiene:** `.gitignore` excludes `.env*` (except `.env.example`); pre-commit / CI secret scanning (`gitleaks` or regex check) blocks accidental key commits. *(One-line rationale: Automated scanning catches leaked keys before they hit git history.)*
- **Production Injection:** Secrets are stored in Vercel / GitHub Actions Encrypted Environment Variables and rotated after any suspected exposure. *(One-line rationale: Platform secret stores decouple credentials from source control.)*

---

## 7. Pre-Launch Security Checklist

- [ ] `GEMINI_API_KEY`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `PII_HASH_SALT` exist only in server `.env` / Vercel Env Vars (confirmed absent in `.next/static/`).
- [ ] All `/api/v1/*` routes (except `/health`, `/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/password-reset/*`) enforce JWT + RBAC checks.
- [ ] `POST`, `PATCH`, and `DELETE` endpoints validate `X-CSRF-Token` and `Origin`.
- [ ] Security headers (`CSP`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`) verified in `next.config.ts`.
- [ ] Citizen messages containing `<script>`, SQL payloads, phone numbers, and prompt-injection strings pass automated unit/integration tests cleanly.
- [ ] Seed/demo passwords changed or disabled before any public internet exposure beyond prototype review.
- [ ] `advisory_only = true` DB constraint and non-dispatch UI banner verified active.
