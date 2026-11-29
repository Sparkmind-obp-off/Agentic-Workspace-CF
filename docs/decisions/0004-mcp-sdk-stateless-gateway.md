# ADR 0004: Stateless MCP gateway with the official TypeScript SDK on Pages Functions

- Status: Accepted (implemented)
- Date: 2026-11-29
- Supersedes: the package recommendation in the former `cloudflare-mcp-implementation.md` (agents + `@modelcontextprotocol/server@2.3.1`)

## Context
ADR 0002 makes MCP a first-class interface sharing services with REST. The prior guide recommended the Cloudflare Agents SDK `createMcpHandler` with MCP SDK v2. Requirements for this phase: stateless, zero-cost, small bundle, deployable on Cloudflare Pages, testable in Node.

## Decision
1. Use `@modelcontextprotocol/sdk` **1.32.2** (`McpServer` + `WebStandardStreamableHTTPServerTransport`) inside the existing Hono app at `POST /mcp`.
2. Stateless mode (no session id), JSON responses; a new server per request built with only the caller's permitted tools.
3. `CfWorkerJsonSchemaValidator` instead of Ajv (Workers forbid `eval`-based code generation).
4. Authentication: hashed, scoped, revocable API keys (bearer). OAuth 2.1 via `@cloudflare/workers-oauth-provider` is the next phase, with D1-backed storage.
5. Tools are thin adapters over `WorkspaceService`; no admin tools over MCP.

## Consequences
+ No `agents` dependency; same code runs in Vitest and workerd; verified end-to-end.
+ Works with MCP clients that accept static headers.
− Clients requiring OAuth cannot connect yet; ChatGPT eligibility is additionally plan-gated.
− No server-initiated notifications/streaming (not needed for poll-based runs).
− Future migration to SDK v2 packages should be evaluated when v2 is the documented default for Workers.
