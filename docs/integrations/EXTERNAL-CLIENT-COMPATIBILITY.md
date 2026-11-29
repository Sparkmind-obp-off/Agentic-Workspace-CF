# External Client Compatibility

| Client type | Connect via | Auth today | Status |
|---|---|---|---|
| MCP clients supporting remote HTTP + custom headers | `POST /mcp` | Static bearer key | ✅ protocol verified with JSON-RPC over curl and in-process tests; specific desktop/IDE clients not tested |
| MCP clients that require OAuth 2.1 | `/mcp` | — | ❌ OAuth not implemented |
| ChatGPT custom MCP | `/mcp` | OAuth or none per ChatGPT UI | ⛔ see below |
| Any HTTP client / automation tool | REST `/api/v1/*` | Bearer key | ✅ |
| LangGraph Agent Server (outbound) | adapter | `X-Api-Key` | 🟡 mock-tested |

## ChatGPT
- Official OpenAI help article (fetched 2026-11-29): custom MCP server connections and full MCP support are listed for **ChatGPT Business and Enterprise/Edu on web**.
- Third-party articles claim Plus/Pro access through Developer Mode — **UNVERIFIED** against the official article; do not promise it.
- ChatGPT Free: not supported.
- A static bearer token is not automatically accepted by ChatGPT's connector UI; OAuth support is the expected path. Do not make the owner's personal ChatGPT account a development prerequisite — test with protocol-level tests and other MCP clients.

## Security reminders for client operators
- Issue one key per client with the narrowest scopes; revoke via `DELETE /api/v1/keys/{id}`.
- Read-only assistants: `["workspace:read","runs:read","providers:read"]`.
- Never paste the owner (admin) key into third-party tools.
