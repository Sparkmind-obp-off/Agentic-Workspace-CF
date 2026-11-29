# Cloudflare MCP Implementation Guide

## Selected server approach

For a new Cloudflare Worker MCP server, use the current Cloudflare Agents SDK stateless handler path:

- `createMcpHandler` from `agents/mcp/server`
- MCP SDK v2 package `@modelcontextprotocol/server`
- Zod schemas for tool inputs
- Cloudflare OAuth Provider Library for OAuth-protected remote access

Cloudflare's current documentation describes `createMcpHandler` as the stateless Streamable HTTP server path and identifies `McpAgent` as deprecated/feature-frozen. Do not start a new implementation on the deprecated `McpAgent` API.

Official references:
- https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/
- https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/
- https://developers.cloudflare.com/agents/model-context-protocol/guides/migrate-to-mcp-sdk-v2/

## Package compatibility

Cloudflare's handler documentation currently shows this package family:

```sh
npm install agents @modelcontextprotocol/server@2.3.1 zod
```

Treat the MCP SDK version as a compatibility pin, not an invitation to independently upgrade packages. Confirm the exact version required by the installed Agents SDK before changing package manifests.

For OAuth-protected MCP, evaluate:
- `@cloudflare/workers-oauth-provider`
- Resource metadata and protected-resource discovery.
- Authorization, token, and dynamic client registration endpoints as required by the supported client profile.
- Refresh token issuance and rotation.

Do not expose an unauthenticated write-capable MCP server.

## Handler shape

The intended Worker composition is:

1. Validate request method and route.
2. Validate Host and Origin using an explicit allowlist.
3. Authenticate and resolve the principal.
4. Build an authorization context scoped to a workspace.
5. Construct an MCP server factory with only the tools permitted for that principal.
6. Pass the request to `createMcpHandler`.
7. Route every tool to shared application services.
8. Record audit metadata and execution correlation IDs.

The MCP server must not own duplicate business logic.

## Stateless execution model

The handler is stateless per request. Store durable application state in D1, R2, Durable Objects, or other explicitly configured Cloudflare bindings. Do not depend on MCP transport session memory for workflow state.

For long-running work:
- Return an execution identifier promptly.
- Dispatch bounded asynchronous work.
- Let clients poll execution status/results.
- Add streaming only after verifying the client and runtime support.
- Use durable checkpoints and idempotency to recover safely.

## Security gates

Before publishing an endpoint:
- OAuth/resource-server configuration is verified.
- Host and Origin validation are active.
- Every tool is permission-scoped.
- Workspace isolation is tested.
- Rate limits are active.
- Secret values never appear in tool results or logs.
- Write tools require policy checks and approval where appropriate.
- No raw database, shell, or unrestricted fetch tool is exposed.

CORS is not authentication.

## ChatGPT plan compatibility

The MCP server should be a standards-based remote endpoint, but ChatGPT's ability to attach to it is controlled by the user's ChatGPT plan and workspace policies. Current OpenAI documentation lists custom MCP connections/full MCP write support for Business and Enterprise/Edu, with Pro limited to read/fetch; Plus is not listed for custom MCP connections. Do not implement a plan bypass or claim Plus can connect directly.

Provide an independently testable MCP endpoint for other compatible clients and keep REST/OpenAPI available.

## Implementation status

This document records the selected implementation approach. It does not mean the Worker handler, OAuth endpoints, or public MCP URL have been deployed or verified.
