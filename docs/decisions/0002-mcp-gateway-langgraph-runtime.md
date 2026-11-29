# ADR 0002: MCP Gateway and Optional LangGraph Runtime

- Status: Accepted as target architecture
- Date: 2026-11-30

## Context

Agentic Workspace CF needs to be accessible to external AI clients and tools while retaining a single security, tenant, approval, and cost-governance boundary. ChatGPT plan capabilities vary; an MCP endpoint alone cannot grant an account features that its plan does not support. LangGraph may be useful for graph orchestration, but a hosted Agent Server introduces a separately configured runtime and possible usage costs.

## Decision

1. Agentic Workspace CF owns the control plane and policy boundary.
2. Remote MCP over Streamable HTTP is a first-class external interface.
3. Versioned REST + OpenAPI is maintained as a parallel interface.
4. Both interfaces call shared application services; neither implements separate business rules.
5. Cloudflare Native remains the default runtime.
6. LangGraph Agent Server is an optional runtime adapter, disabled until explicitly configured and verified.
7. All runtime executions are represented in the platform's own execution model and audit trail.
8. The product must document ChatGPT plan restrictions and must not claim universal Plus/Free custom MCP write support.
9. No paid services, billing changes, secrets, or production deployments are activated automatically.

## Consequences

Positive:
- External clients can integrate without coupling the product to one ChatGPT plan.
- Native Cloudflare execution remains independent of LangGraph.
- Governance is centralized.
- MCP and REST share one authorization boundary.

Trade-offs:
- OAuth and MCP transport compatibility require careful implementation and testing.
- A LangGraph Agent Server must be deployed and maintained separately.
- Direct ChatGPT custom-MCP access depends on OpenAI plan/workspace eligibility.
- Initial polling-based execution is simpler and more portable than promising unsolicited bidirectional streaming.

## Security requirements

- OAuth 2.1 or a client-compatible secure authentication mechanism.
- Workspace-scoped authorization.
- Per-tool permissions.
- Origin/Host validation.
- Rate limiting and bounded execution.
- Audit logging.
- Approval for sensitive writes.
- No secrets in source control or tool outputs.
