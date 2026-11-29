# Build and Integration Decisions — Log

| Date | Decision | Record |
|---|---|---|
| 2026-11-30* | Capability-first; Cloudflare = control plane, not agent runtime | ADR 0003 |
| 2026-11-29 | MCP via `@modelcontextprotocol/sdk` stateless Streamable HTTP on Pages Functions; API-key auth now, OAuth next | ADR 0004 |
| 2026-11-29 | Per-agent runtime registry (`echo`, `langgraph`) | `src/runtimes/` |
| 2026-11-29 | D1 as the only storage (hosted-deploy compatible; no KV) | `migrations/0001_initial_schema.sql` |
| 2026-11-29 | Deploy BYOK to owner's Cloudflare account on owner request | CLOUDFLARE-INTEGRATION |

\* dated in the earlier ADR; the system date of this run was 2026-11-29.

## Verification

All commands were executed on 2026-11-29 in the sandbox.

| Check | Command | Result |
|---|---|---|
| Baseline tests | `npx vitest run` (before changes) | 10 passed, 0 failed |
| Unit + integration tests | `npm test` | **56 passed, 0 failed, 0 skipped** (6 files) |
| Typecheck | `npm run typecheck` | exit 0 |
| Build | `npm run build` | `dist/_worker.js` 494 KB |
| Dependency audit | `npm audit` | 0 vulnerabilities |
| Local runtime smoke (workerd + local D1) | `/tmp/smoke.sh http://localhost:3000 <token>` | unauth 401; bootstrap 201 then 409; echo run succeeded; idempotent replay 200; gated run `waiting_approval` → approve → `succeeded`; MCP initialize (2025-06-18) OK; 11 tools for admin, 5 for read-only key; MCP tool call OK; read-only audit 403; foreign Origin 403; 8 audit events |
| Remote migration | `wrangler d1 migrations apply … --remote` | 0001 applied (15 commands) |
| Production public checks | curl `https://agentic-workspace-cf.pages.dev` | `/health` 200 database=true; `/` 200; OpenAPI 16 paths; REST unauth 401; MCP unauth 401; bad token 401; foreign Origin 403; bootstrap 403 (secret not set); HSTS/nosniff/frame headers present |

Not verified: authenticated production flows (requires owner bootstrap), LangGraph live calls, OAuth, ChatGPT, CPU-time behaviour under production load.
