# External Integrations: MCP, ChatGPT, and LangGraph

## Purpose

Agentic Workspace CF is the control plane and policy boundary. External clients connect to it; they do not receive direct access to D1, R2, provider credentials, or runtime internals.

The platform exposes two external interfaces:

- **MCP over remote HTTPS** for MCP-capable clients.
- **Versioned REST API + OpenAPI** for ordinary HTTP/API clients and integration fallbacks.

The execution layer supports two runtime families:

- **Cloudflare Native** — the default and self-contained runtime.
- **LangGraph Agent Server** — optional, explicitly configured, and accessed through a runtime adapter.

## Important ChatGPT plan boundary

A server being MCP-compatible does not grant every ChatGPT plan permission to connect to it.

OpenAI's current custom-MCP documentation says:
- Full custom MCP connections and write/modify actions are available to ChatGPT Business and Enterprise/Edu on web.
- Pro custom MCP support is limited to read/fetch.
- ChatGPT Plus is not listed as having full custom remote MCP connections or write actions in that documentation.
- Custom MCP apps are currently web-only, not mobile.
- ChatGPT's built-in connectors and custom MCP apps are different capabilities.

Therefore:
1. Build a standards-based remote MCP server independently of ChatGPT.
2. Do not promise that ChatGPT Free or Plus can attach it as a custom app.
3. Keep REST/OpenAPI available for other clients that support authenticated HTTP APIs.
4. Treat OpenAI API access as separate from a ChatGPT subscription; ChatGPT Plus does not itself provide API credits.
5. Verify the current plan and account UI before claiming a direct ChatGPT connection is available.

Official reference: https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt

## MCP endpoint target

Planned public endpoint:

`https://<configured-domain>/mcp`

Use **Streamable HTTP**, not legacy HTTP+SSE, for new remote integrations. Implement protocol negotiation and message handling according to the current MCP specification and the selected supported protocol revision.

Do not publish a public endpoint until authentication, origin/host validation, rate limiting, and tool authorization are implemented.

### MCP tool groups

Read-only tools (first release):
- `workspace.get_status`
- `agents.list`
- `agents.get`
- `workflows.list`
- `workflows.get`
- `executions.list`
- `executions.get`
- `executions.get_result`

Controlled action tools (later release, explicit authorization):
- `agents.start`
- `workflows.start`
- `executions.cancel`
- `approvals.request`
- `approvals.approve`
- `approvals.reject`

Every tool must have a stable input schema, workspace scope, permission requirement, audit event, and bounded execution behavior. Do not expose raw SQL, arbitrary shell, unrestricted network fetch, secrets, or unrestricted provider calls.

## Authentication and authorization

The production design should support OAuth 2.1 / the MCP authorization profile where required by the client, including resource metadata and refresh-token behavior. A static bearer token may be useful for controlled service-to-service development, but it must not be represented as a universally compatible ChatGPT authentication method.

Requirements:
- Validate issuer, audience, expiry, and scopes for OAuth tokens.
- Bind each principal to an authorized workspace.
- Enforce per-tool scopes server-side.
- Rotate and revoke credentials.
- Never return provider secrets.
- Apply rate and execution limits.
- Log principal, workspace, tool, request ID, decision, and outcome without logging credentials or sensitive payloads.
- Validate Origin and Host; reject DNS rebinding and unexpected origins.
- Require confirmation/approval for consequential writes.

## Runtime routing

Cloudflare Native is always the default.

LangGraph is optional and must be enabled only when all are true:
- Owner explicitly enables it.
- A valid HTTPS Agent Server base URL is configured.
- A server credential is configured as a secret, never committed.
- Health and authentication checks pass.
- The selected agent/workflow is allowed to use that runtime.

The runtime adapter must translate external thread/run identifiers and statuses into internal execution records. External runtime status is not an authorization decision.

Do not assume that LangSmith Plus includes unlimited compute, arbitrary deployment capacity, or all required features. Verify current plan entitlements, usage limits, and metered charges before configuring a real deployment.

## Communication model

Initial release uses bounded request/response:
1. Client calls MCP or REST.
2. Gateway authenticates and authorizes.
3. Application service creates or retrieves an execution.
4. Runtime adapter dispatches work.
5. Client receives an execution ID and status.
6. Client polls for status/results.

Add streaming only after verifying the Cloudflare runtime limits, transport support, and client compatibility. Do not claim unsolicited full-duplex communication from a stateless request/response endpoint.

## Deployment boundaries

- Local development and mocked adapter tests may be performed without paid services.
- A public MCP endpoint requires a configured HTTPS domain and deployed Worker.
- OAuth requires a configured identity provider and callback/metadata setup.
- LangGraph integration requires a real Agent Server deployment and credentials.
- ChatGPT direct connection additionally requires an eligible ChatGPT plan/workspace and web UI support.
- No paid resource, Cloudflare billing change, production deployment, secret update, or production migration is authorized by this document.

## Acceptance checklist

- [ ] MCP protocol initialization and negotiation work.
- [ ] Streamable HTTP transport works with a conforming MCP client.
- [ ] Tool discovery returns deterministic, permission-filtered tools.
- [ ] Tool calls are authenticated and workspace-scoped.
- [ ] Unauthorized calls are rejected.
- [ ] REST and MCP share application services.
- [ ] Native runtime remains usable with LangGraph disabled.
- [ ] LangGraph adapter rejects missing, invalid, or non-HTTPS configuration.
- [ ] Runtime execution IDs and statuses are correlated.
- [ ] ChatGPT plan restrictions are documented accurately.
- [ ] Real external connectivity is only marked verified after an actual end-to-end test.
