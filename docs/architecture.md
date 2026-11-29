# Architecture

## Product definition
Agentic Workspace CF is a **capability-first control plane**. It governs and exposes agent runtimes (LangGraph / LangSmith Agent Server first) through one workspace boundary — scopes, approvals, audit, rate limits — over two interfaces (MCP and REST). It does not re-implement agent execution, persistence, checkpoints or tracing.

## Implemented layout (2026-11-29)
```
src/
  domain/          workflow.ts (state machine), types.ts (entities, scopes, errors)
  application/     workspace-service.ts (ALL business logic), repository.ts (port),
                   provider-registry.ts, runtime-routing.ts (HTTPS/enablement guard)
  security/        auth.ts (bearer keys, scopes), crypto.ts, rate-limit.ts
  runtimes/        runtime.ts (port), echo.ts (diagnostic), langgraph.ts (Agent Server adapter)
  infrastructure/  d1-repository.ts (production), memory-repository.ts (tests)
  interfaces/      http.ts (Hono app: REST + /mcp), mcp.ts (tools), openapi.ts, ui.ts, errors.ts
  index.ts         Pages Functions entry (binds D1)
migrations/        0001_initial_schema.sql
```

## Request flow
```
Client ──REST /api/v1/*──┐
                         ├─▶ auth (hashed key, fail closed) ─▶ rate limit (D1) ─▶ WorkspaceService
Client ──MCP POST /mcp───┘     (+ Origin check, scope-filtered tool list)            │
                                                                                     ├─▶ Repository (D1, workspace-scoped)
                                                                                     ├─▶ Audit (D1)
                                                                                     └─▶ RuntimeAdapter ─▶ echo | LangGraph Agent Server (HTTPS)
```
REST and MCP never contain business logic; both call `WorkspaceService`, so authorization, validation and audit are identical.

## Planes and owners
| Plane | Owner | Status |
|---|---|---|
| Control plane (workspaces, keys, scopes, agents, approvals, audit, providers) | This repo on Cloudflare Pages Functions + D1 | ✅ |
| Agent framework | LangGraph (in owner's graph project) | external |
| Execution | LangSmith Agent Server via `LangGraphRuntime` | 🟡 adapter; ⛔ needs paid plan approval |
| Observability / evals | LangSmith (traces emitted by Agent Server) | ⛔ |
| Interfaces | MCP (SDK 1.32.2, stateless Streamable HTTP) + REST/OpenAPI 3.1 | ✅ |
| Identity for humans / OAuth | Deferred (Cloudflare Access or workers-oauth-provider) | 📄 |

## Run lifecycle
`queued → [waiting_approval →] queued → running → succeeded | failed | cancelled`. Runtime interrupts map to `waiting_approval`. Unknown runtime statuses map to `failed` (fail closed). Idempotency per workspace via unique index.

## Security boundaries
- Workspace derived from the credential only; every repository method takes `workspaceId`.
- Admin (key management) is REST-only; MCP exposes no admin tools.
- Secrets only in Cloudflare secrets; D1 stores key hashes, never raw tokens or provider keys.

## Non-goals
Reimplementing LangGraph/LangSmith; custom agent runtime on Workers; unrestricted shell/SQL/fetch tools; automatic paid provisioning.

See ADR 0003 (capability-first) and ADR 0004 (MCP gateway).
