# MCP Integration

Status: **implemented and verified** (unit tests, local workerd + D1 smoke test, production unauthenticated-path checks). Authenticated production use needs the owner bootstrap (see README).

## Endpoint
`POST https://agentic-workspace-cf.pages.dev/mcp` — Streamable HTTP, **stateless** (no `Mcp-Session-Id`), JSON responses (`enableJsonResponse: true`).
- `GET`/`DELETE /mcp` → 405 (no standalone SSE stream, no sessions).
- Required headers: `Authorization: Bearer <aw_ key>`, `Content-Type: application/json`, `Accept: application/json, text/event-stream`.
- Protocol versions negotiated by SDK 1.32.2: `2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05`.

## Implementation (ADR 0004)
- `@modelcontextprotocol/sdk` 1.32.2 `McpServer` + `WebStandardStreamableHTTPServerTransport` (Web Fetch API, runs in Workers).
- `CfWorkerJsonSchemaValidator` (no `eval`; Ajv is not used at runtime).
- One server + transport per request; durable state lives in D1, never in transport memory.
- File: `src/interfaces/mcp.ts`. Every tool delegates to `WorkspaceService` — the same code path as REST.

## Request pipeline
1. Origin check: if an `Origin` header is present it must equal the deployment origin or be listed in `MCP_ALLOWED_ORIGINS` (DNS-rebinding/cross-site protection). Non-browser clients send no Origin.
2. Method check (POST only).
3. Bearer authentication (fail closed, 401 + `WWW-Authenticate`).
4. Per-key rate limit (D1, default 120/min, 429 + `Retry-After`).
5. Build server with **only the tools the key's scopes allow**.
6. Tool → `WorkspaceService` → repository (workspace-scoped) → audit.

## Tools
| Tool | Scope | Read-only |
|---|---|---|
| `workspace_overview` | workspace:read | ✅ |
| `list_agents` | workspace:read | ✅ |
| `list_runs` | runs:read | ✅ |
| `get_run` (`refresh` polls runtime) | runs:read | ✅ |
| `list_approvals` | runs:read | ✅ |
| `list_providers` | providers:read | ✅ |
| `runtime_health` | providers:read | ✅ |
| `submit_run` (idempotencyKey) | runs:write | ❌ |
| `cancel_run` (destructiveHint) | runs:write | ❌ |
| `decide_approval` | approvals:write | ❌ |
| `create_agent` | agents:write | ❌ |

Administrative operations (API keys) are **not** exposed over MCP. Tool errors are returned as `isError: true` results with a safe `{error:{code,message}}` body.

## Client configuration example
```json
{
  "mcpServers": {
    "agentic-workspace": {
      "type": "http",
      "url": "https://agentic-workspace-cf.pages.dev/mcp",
      "headers": { "Authorization": "Bearer aw_..." }
    }
  }
}
```
Use a key with the narrowest scopes needed (e.g. `["workspace:read","runs:read"]` for read-only assistants).

## Protocol-level test (curl)
```bash
curl -s -X POST "$BASE/mcp" -H "authorization: Bearer $KEY" \
  -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## Not yet implemented
- OAuth 2.1 / MCP authorization profile (protected-resource metadata, DCR). Clients that *require* OAuth cannot connect yet. Planned with `@cloudflare/workers-oauth-provider` (MIT, 1.4.0); storage must use D1 for hosted deploys (KV is BYOK-only).
- Streaming/SSE progress notifications.
- Resources and prompts.
