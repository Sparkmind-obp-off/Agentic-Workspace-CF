# Capability Audit — 2026-11-30

## Executive finding
Static audit of main at 36c52351c0ef4cb609340ccd731be9fd239d3be4. The repository is an early scaffold and its architecture is misaligned with the clarified goal: it makes Cloudflare Native the primary agent runtime and LangGraph optional. The target is capability-first reuse of LangGraph, LangSmith Agent Server, LangSmith observability/evaluation, Cloudflare and existing providers.

## Current repository state

| Area | Finding | Status |
|---|---|---|
| README / architecture / ADRs / roadmap | Present; runtime direction conflicts with product intent | Corrected in this audit |
| Workflow domain | Basic state transitions | Scaffold only |
| Runtime routing | Native Cloudflare vs optional LangGraph URL | Too narrow; no LangSmith distinction |
| Tests | Two Vitest suites authored | Not executed/verified |
| Dependencies | TypeScript + Vitest only | No LangGraph, LangSmith, MCP or Cloudflare dependencies |
| Worker/Wrangler | No entrypoint or config | Missing |
| LangGraph / Agent Server | No integration | Missing |
| LangSmith traces/evals | No integration | Missing |
| MCP/OAuth and REST/OpenAPI | Documentation only | Not implemented |
| D1/R2 adapters | No schema/adapters | Missing |
| Provider registry | No capability inventory in code | Missing |
| UI | Not found | Missing |
| Deployment | No verified deployment | Missing |

## Correct capability boundaries
- **LangGraph**: open-source framework for graph-based agent workflows.
- **LangSmith Agent Server**: managed execution/deployment runtime and APIs for assistants, threads, runs, persistence, task queue, streaming, human review and supported MCP/A2A interfaces.
- **LangSmith observability/evaluation**: tracing, debugging, monitoring and evaluations, subject to plan entitlements.
- **Cloudflare**: Agentic Workspace product/control plane, web/API hosting, webhooks, identity integration, metadata, artifacts and supporting infrastructure.
- **MCP**: external access protocol, not an agent runtime. Inventory existing MCP interfaces before building a gateway.
- **Agentic Workspace**: unified UX, workspace identity/policy, capability registry, provider aggregation, governance, approvals, audit and product-specific integrations.

Current official LangChain material uses the name LangSmith Agent Server; older sources may say LangGraph Platform or LangSmith Deployment. Managed deployment access and price must be verified. Self-hosting may require API/queue processes, PostgreSQL, Redis and containers, conflicting with no-VPS/no-Docker constraints.

## Required corrections
1. Supersede ADR 0001's Full Native Cloudflare Runtime decision.
2. Correct ADR 0002: LangGraph is a preferred framework, not an afterthought.
3. Separate framework, managed execution, observability/evaluation, product control plane and access protocol.
4. Reuse Agent Server persistence, queues, checkpointing, streaming and human review instead of duplicating them.
5. Inventory MCP endpoints exposed by Agent Server/providers; build a product facade only for unified auth, tenant scope, permissions, audit, approvals and aggregation.
6. Add a capability registry for feature, version, plan, price, quota, license, runtime, auth, data handling, tests and fallback.
7. Apply reuse → configure → integrate → upgrade → enhance → build only for verified gaps.

## Limitations
Static GitHub audit only. Tests were not run. Private entitlements, credentials, live calls and deployments were not verified.

## Official references
- https://langchain-ai.github.io/langgraph/concepts/langgraph_server/
- https://www.langchain.com/langsmith/agent-server
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/queues/platform/limits/
- https://developers.cloudflare.com/workflows/reference/pricing/
- https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/basic/transports/streamable-http.mdx
