# Dependency and Security Policy

## Dependencies
- Prefer zero new dependencies; justify each one in BUILD-VS-REUSE-DECISIONS.
- Runtime dependencies (2026-11-29): `hono`, `@modelcontextprotocol/sdk`, `@cfworker/json-schema`, `zod`, all MIT.
- `npm audit` result 2026-11-29: **0 vulnerabilities** (all deps) after the vitest upgrade.
- Commit `package-lock.json`; install with `npm ci` for reproducibility.
- Worker bundle 494 KB uncompressed (limit 64 MiB). Watch for growth; MCP SDK is the largest contributor.

## Secrets
- Never in source, `wrangler.jsonc`, D1 plaintext, logs, tool results, or browser storage.
- Local: `.dev.vars` (gitignored; template `.dev.vars.example`).
- Production: `wrangler pages secret put <NAME> --project-name agentic-workspace-cf`.
- API keys are stored as SHA-256 hashes; raw tokens are shown once.
- Console keeps the token in a JS variable only (tested: no `localStorage.setItem`).

## Enforced controls (code)
Fail-closed bearer auth · scope checks in the service layer (shared by REST and MCP) · workspace-scoped repository queries · D1 rate limiting · Zod validation + 32 KiB input cap · Origin check on `/mcp` · secure headers (HSTS, nosniff, frame options) · safe error mapping (500s never leak messages) · constant-time bootstrap token comparison · separation of duties on approvals · audit trail for all writes · no admin tools over MCP · no raw SQL/shell/fetch tools.

## Known gaps
- No OAuth/SSO for humans; console relies on API keys.
- No CSP header customisation (console loads Tailwind CDN script).
- No data-retention job for `audit_events`/`runs`.
- No automated secret scanning (no CI by owner policy) — review diffs manually before pushing.
