# ADR 0002: Unified MCP and API access layer

- Status: Accepted; runtime wording superseded by ADR 0003
- Date: 2026-11-30

## Context
Agentic Workspace CF must expose product capabilities to external AI clients and applications while maintaining one workspace authorization, policy, approval and audit boundary.

## Decision
1. MCP and REST/OpenAPI are first-class external access interfaces.
2. Both call shared product application services and share authorization and governance.
3. Inventory MCP interfaces already exposed by LangSmith Agent Server and connected providers before building a new server.
4. Reuse existing MCP server capabilities wherever they meet requirements.
5. Build a product MCP gateway/facade only for unified endpoint, identity/workspace mapping, per-tool scopes, permission filtering, audit, approvals, tool aggregation and stable product-owned tools.
6. Validate current MCP specification, protocol revision, SDK and client compatibility before implementation.
7. Validate Origin and Host, authenticate every request, scope tools to workspaces and audit calls.
8. Do not expose unauthenticated write tools.
9. ChatGPT custom MCP availability depends on ChatGPT plan/workspace eligibility; the endpoint cannot bypass plan restrictions.
10. No paid services, billing changes, secret changes or production deployments are activated automatically.

## Consequences
The product avoids rebuilding MCP servers already provided by integrated platforms. A product gateway can unify policy and provider tools where required. REST/OpenAPI remains available to clients that do not support MCP. Authentication and transport compatibility must be tested against actual clients.
