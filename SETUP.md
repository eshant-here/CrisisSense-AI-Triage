# Local Development Setup Guide (`SETUP.md`): CrisisSense

> [!NOTE]
> These copy-paste commands match the planned `package.json`, `.env.example`, and `prisma/` configuration defined in `ARCHITECTURE.md` and `DATABASE.md` (to be scaffolded in `PLAN.md` Phase 1).

---

## 1. Prerequisites & Required Versions

- **Node.js:** `v20.11+` LTS (or `v22.x`) — verify with `node -v`
- **npm:** `v10.x+` — verify with `npm -v`
- **PostgreSQL:** `16.x` (local install, Docker Desktop, or free Supabase/Neon cloud DB)
- **Git:** `2.40+` — verify with `git --version`
- **Google Gemini API Key:** Free or paid key from Google AI Studio (server-side only)

---

## 2. Clone, Install & Configure `.env`

### macOS / Linux (bash/zsh)
```bash
git clone <your-repo-url> crisissense
cd crisissense
npm install
cp .env.example .env
```

### Windows (PowerShell)
```powershell
git clone <your-repo-url> crisissense
cd crisissense
npm install
Copy-Item .env.example .env
```

Open `.env` and fill in the required server secrets:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/crisissense?schema=public"
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/crisissense?schema=public"
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
GEMINI_MODEL_PRIMARY="gemini-2.5-flash"
JWT_ACCESS_SECRET="generate-a-64-char-random-hex-string-here"
JWT_REFRESH_SECRET="generate-a-different-64-char-random-hex-string"
PII_HASH_SALT="generate-a-32-char-random-salt-here"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
AI_TIMEOUT_MS="8000"
CONFIDENCE_THRESHOLD="0.70"
```

> **Quick Secret Generator:**
> - **macOS/Linux:** `openssl rand -hex 32`
> - **Windows PowerShell:** `[System.BitConverter]::ToString((1..32 | ForEach-Object { Get-Random -Maximum 256 })).Replace('-','').ToLower()`

---

## 3. Database Setup, Migrations & Seed

### Option A: Local PostgreSQL via Docker (Recommended for uniform setup)
```bash
docker run --name crisissense-pg -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=crisissense -p 5432:5432 -d postgres:16
```

### Option B: Managed Cloud Postgres (Supabase / Neon)
Paste your pooled connection string into `DATABASE_URL` and direct connection string into `DIRECT_URL` inside `.env`.

### Run Migrations & Seed Data (All OS)
```bash
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
```

---

## 4. Start the Development Server

```bash
npm run dev
```
Open **`http://localhost:3000`** in your browser.
- Health check URL: **`http://localhost:3000/api/v1/health`**
- Seeded login (after Phase 2): `priya.operator@crisissense.local` (check `prisma/seed.ts` for dev seed password).

---

## 5. Run Automated Tests & Checks

```bash
npm run typecheck      # TypeScript strict check
npm run lint           # ESLint check
npm test               # Vitest unit & API integration tests
npx playwright install # First-time browser install for E2E
npm run test:e2e       # Playwright end-to-end & accessibility tests
```

---

## 6. Common Setup Errors & Fixes (Troubleshooting)

1. **`P1001: Can't reach database server at localhost:5432`**
   - **Cause:** PostgreSQL service or Docker container is not running.
   - **Fix:** Run `docker start crisissense-pg` (Docker), `brew services start postgresql@16` (macOS), `sudo systemctl start postgresql` (Linux), or start the `postgresql-x64-16` Windows service.
2. **`Error: Environment variable not found: DATABASE_URL`**
   - **Cause:** `.env` was not created or Prisma CLI couldn't read it.
   - **Fix:** Ensure `.env` exists in the project root (not `.env.local` only, since Prisma CLI reads `.env` by default).
3. **`EADDRINUSE: address already in use :::3000`**
   - **Cause:** Another Next.js/Node process is occupying port `3000`.
   - **Fix (Windows):** `netstat -ano | findstr :3000` then `taskkill /PID <pid> /F`. **Fix (macOS/Linux):** `lsof -ti:3000 | xargs kill -9`, or run `PORT=3001 npm run dev`.
4. **`Error: @prisma/client did not initialize yet`**
   - **Cause:** Prisma client wasn't generated after `npm install` or schema edit.
   - **Fix:** Run `npx prisma generate` and restart `npm run dev`.
5. **Windows `argon2` native build error (`node-gyp` / Python missing)**
   - **Cause:** Native addon compilation failed on Windows without Visual C++ Build Tools.
   - **Fix:** Use Node.js `20.x` LTS prebuilt binaries (`npm rebuild argon2`) or install Windows Build Tools (`winget install Microsoft.VisualStudio.2022.BuildTools`).
6. **Gemini API `403 PERMISSION_DENIED` or `429 RESOURCE_EXHAUSTED`**
   - **Cause:** Invalid `GEMINI_API_KEY`, restricted API key, or free-tier RPM limit hit during bulk testing.
   - **Fix:** Verify `GEMINI_API_KEY` in `.env` (no quotes/spaces), wait 60s for RPM reset, or verify CrisisSense automatically engages `Fallback Engine` without crashing.
7. **Supabase `prepared statement "s0" already exists` during migrations**
   - **Cause:** Using PgBouncer transaction pooler (`6543`) for `prisma migrate`.
   - **Fix:** Ensure `DATABASE_URL` uses the pooler (`?pgbouncer=true`) and `DIRECT_URL` uses the direct port (`5432`) in `prisma/schema.prisma`.
8. **Playwright fails with `Executable doesn't exist` on Linux/WSL**
   - **Cause:** Chromium binaries or OS system libraries missing.
   - **Fix:** Run `npx playwright install --with-deps chromium`.
9. **PowerShell script execution policy error (`npm.ps1 cannot be loaded because running scripts is disabled`)**
   - **Cause:** Default Windows PowerShell execution policy blocks npm `.ps1` shims.
   - **Fix:** Run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` in PowerShell, or use `npm.cmd run dev`.
