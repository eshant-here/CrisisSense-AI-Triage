# Model Context Protocol (`MCP.md`) Configuration: CrisisSense

> [!IMPORTANT]
> **Least-Privilege Rule:** All MCP servers default to **read-only**. Never store real API keys, database passwords, or tokens in this file or `.mcp.json`—always use `${ENV_VAR}` placeholders.

---

## 1. Useful MCP Servers for CrisisSense

| MCP Server | Why It Is Useful Here | Default Privilege |
|---|---|---|
| **PostgreSQL (`postgres`)** | Inspect `incidents`, `triage_extractions`, `agent_traces`, and indexes during debugging without writing raw ad-hoc scripts. | Read-only (`SELECT` only) |
| **Filesystem (`filesystem`)** | Scoped access to `src/`, `prisma/`, `prompts/`, and `tests/` while blocking `.env` and secret files. | Read/Write within workspace (excl. `.env*`) |
| **GitHub (`github`)** | Read PRs, CI status, and create branches/issues during 24-hour sprint coordination. | Read-only by default; confirm on PR/push |
| **Playwright (`playwright`)** | Drive a real browser to verify `/`, `/ingest`, `/map`, mobile `360px` responsiveness, and `axe-core` accessibility. | Browser automation on `localhost:3000` only |
| **Context7 (`context7`)** | Fetch up-to-date documentation for Next.js 15, Prisma, Tailwind CSS v4, and `@google/genai` without guessing APIs. | Read-only docs lookup |

---

## 2. Exact MCP Configuration Snippet

Place in your local client config (e.g., `.mcp.json` or IDE MCP settings) using environment variable placeholders:

```json
{
  "mcpServers": {
    "postgres": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres", "${POSTGRES_READONLY_URL}"],
      "env": {
        "POSTGRES_READONLY_URL": "${POSTGRES_READONLY_URL}"
      }
    },
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "${WORKSPACE_ROOT}"]
    },
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "${GITHUB_MCP_TOKEN}"
      }
    },
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--allowed-origins", "http://localhost:3000"]
    },
    "context7": {
      "command": "npx",
      "args": ["-y", "@upstash/context7-mcp"]
    }
  }
}
```

---

## 3. Allowed vs. Blocked Tools

| Server | Allowed Tools | Blocked / Forbidden Actions |
|---|---|---|
| **postgres** | `query` (`SELECT` only via read-only DB role `crisissense_ro`), schema inspection | `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, reading `raw_messages.raw_text_encrypted` |
| **filesystem** | `read_file`, `list_directory`, `search_files`, `write_file` inside `src/`, `prisma/`, `prompts/`, `tests/` | Reading or editing `.env`, `.env.local`, private keys, or files outside `${WORKSPACE_ROOT}` |
| **github** | `get_issue`, `list_commits`, `get_pull_request`, `list_workflows` | Force-pushing `main`, merging PRs, modifying repo secrets, deleting branches without confirmation |
| **playwright** | `browser_navigate`, `browser_snapshot`, `browser_click`, `browser_type` on `localhost:3000` | Navigating to external production/live emergency portals or exfiltrating cookies |
| **context7** | `resolve-library-id`, `query-docs` | Passing proprietary data or citizen PII in doc queries |

---

## 4. Permission & Safety Rules

1. **Read-Only by Default:** Connect the `postgres` MCP server using a dedicated PostgreSQL role granted only `SELECT` on non-sensitive views/tables (`GRANT SELECT ON incidents, triage_extractions, agent_traces, verification_actions TO crisissense_ro;`). Never connect with the migration superuser.
2. **Confirm Before Destructive Actions:** Any file deletion, git commit/push, PR creation, or DB migration must be explicitly confirmed by the human developer first.
3. **Zero PII & Zero Secrets in Context:** Never query `raw_messages.raw_text_encrypted` or paste `GEMINI_API_KEY` into AI/MCP tool arguments.
4. **Origin Pinning for Browser MCP:** Restrict Playwright MCP `--allowed-origins` to `http://localhost:3000` during development.

---

## 5. How to Test Each Connection

1. **PostgreSQL:** Ask the assistant to run a read-only check: `SELECT COUNT(*) FROM incidents;` — verify it returns the seeded count (`5`) and confirm `DELETE FROM incidents` fails with permission denied.
2. **Filesystem:** List `prompts/` and verify `.env` is excluded/denied by workspace policy.
3. **GitHub:** Call `list_commits` or `get_pull_request` on the repository to verify `${GITHUB_MCP_TOKEN}` scope.
4. **Playwright:** Start `npm run dev`, navigate to `http://localhost:3000/api/v1/health`, and confirm the prototype disclaimer banner renders in snapshot.
5. **Context7:** Resolve `@google/genai` and fetch `responseSchema` structured output documentation.

---

## 6. Troubleshooting Common Connection Errors

- **`spawn npx ENOENT` (Windows/IDE):** IDE cannot find `npx` in PATH; set full path (e.g., `C:\\Program Files\\nodejs\\npx.cmd`) or use `cmd /c npx` on Windows.
- **`password authentication failed for user` (Postgres):** Verify `${POSTGRES_READONLY_URL}` is exported in the shell launching the MCP client and special characters in password are URL-encoded.
- **`401 Bad credentials` (GitHub):** `${GITHUB_MCP_TOKEN}` expired or missing `repo` read scope; regenerate a fine-grained PAT with read-only metadata/contents permissions.
- **`Browser executable not found` (Playwright):** Run `npx playwright install chromium` in the workspace first.
- **`Connection closed / EOF` on startup:** Run the `npx -y ...` command manually once in terminal to warm the npm cache and inspect stderr output.
