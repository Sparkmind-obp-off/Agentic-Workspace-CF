# Cloudflare Integration

## Deployed resources (owner's account, BYOK, 2026-11-29)
| Resource | Name | Notes |
|---|---|---|
| Pages project | `agentic-workspace-cf` | production branch `main`; https://agentic-workspace-cf.pages.dev |
| D1 database | `agentic-workspace-cf-production` (`5490a677-88a5-4a25-92a6-f6bda2c465e9`) | migration `0001_initial_schema.sql` applied remotely |
| Bindings | `DB` (D1); vars `LANGGRAPH_ENABLED=false`, `RATE_LIMIT_PER_MINUTE=120` | from `wrangler.jsonc` |
| Secrets | none set yet | `BOOTSTRAP_TOKEN` (owner, one-time), `LANGSMITH_API_KEY` (optional) |

The D1 id is an identifier, not a secret. The account now holds 9 D1 databases (Free plan limit: 10).

## Service responsibilities
- **Pages Functions (Workers runtime)**: REST, MCP, console. Stateless per request.
- **D1**: workspaces, api_keys (hashes), agents, runs, approvals, audit_events, rate_buckets.
- **Not used yet**: R2, Queues, Workflows, Durable Objects, Workers AI, KV (see INTEGRATION-OPPORTUNITIES).

## Free-tier fit (verified limits)
- 10 ms CPU/request: handlers are I/O-bound; MCP per-request server construction measured fine locally (not profiled in production — monitor Error 1102).
- 100k requests/day; D1 100k writes/day: each authenticated request writes ≥1 row (rate bucket) plus audit rows on writes. `last_used_at` writes are throttled to once per 15 min per key.

## Manual deployment (no CI/CD)
```bash
npm run verify                         # typecheck + tests + build
npx wrangler d1 migrations apply agentic-workspace-cf-production --remote   # only when new migrations exist (owner approval)
npx wrangler pages deploy dist --project-name agentic-workspace-cf --branch main
```

## Local development
```bash
cp .dev.vars.example .dev.vars          # set BOOTSTRAP_TOKEN
npm run db:migrate:local && npm run build
pm2 start ecosystem.config.cjs          # wrangler pages dev on :3000 with local D1
```
Note: do not pass `--d1=DB` to `pages dev`; it creates a separate empty database instead of the migrated one bound via `wrangler.jsonc`.
