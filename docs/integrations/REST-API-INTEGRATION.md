# REST API Integration

Base: `https://agentic-workspace-cf.pages.dev` · Spec: `GET /openapi.json` (OpenAPI 3.1, contract-tested).
Auth: `Authorization: Bearer <aw_ key>`. Errors: `{ "error": { "code", "message", "issues?" } }`.

| Method | Path | Scope | Notes |
|---|---|---|---|
| GET | `/health` | public | `{status, version, database}` |
| GET | `/openapi.json` | public | |
| POST | `/api/v1/bootstrap` | `X-Bootstrap-Token` | One-time; 403 if secret unset, 409 if already bootstrapped; 5 attempts/10 min/IP |
| GET | `/api/v1/workspace` | workspace:read | overview + caller scopes |
| GET/POST | `/api/v1/agents` | workspace:read / agents:write | `runtime`: `echo`, `langgraph` (needs `assistantId`), `none` |
| GET | `/api/v1/agents/{id}` | workspace:read | |
| GET | `/api/v1/runs?status=&limit=` | runs:read | |
| POST | `/api/v1/runs` | runs:write | body `{agentId, input, idempotencyKey?}` or `Idempotency-Key` header; 201 new / 200 replay; input ≤ 32 KiB |
| GET | `/api/v1/runs/{id}?refresh=true` | runs:read | refresh polls external runtime |
| POST | `/api/v1/runs/{id}/cancel` | runs:write | 409 if terminal |
| GET | `/api/v1/approvals?status=` | runs:read | |
| POST | `/api/v1/approvals/{id}/decision` | approvals:write | `{decision:"approve"|"reject", reason?}`; submitter cannot self-approve unless admin |
| GET | `/api/v1/providers` | providers:read | live configuration state |
| GET | `/api/v1/runtimes` | providers:read | runtime health (may call Agent Server `/ok`) |
| GET | `/api/v1/audit?limit=` | audit:read | |
| GET/POST | `/api/v1/keys` | admin | token returned once; hashes never returned |
| DELETE | `/api/v1/keys/{id}` | admin | cannot revoke the calling key |

Headers on authenticated responses: `X-RateLimit-Limit`, `X-RateLimit-Remaining`; 429 includes `Retry-After`.

## Run lifecycle
`queued → running → succeeded|failed|cancelled`, with `waiting_approval` either before dispatch (agent `requiresApproval`) or from a runtime interrupt. Terminal states are final. Enforced in `src/domain/workflow.ts`.
