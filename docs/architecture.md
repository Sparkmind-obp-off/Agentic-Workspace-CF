# Architecture

## Product definition
Agentic Workspace CF is a **capability-first product/control plane**. It composes mature agent frameworks, managed execution platforms, observability products, cloud infrastructure and external providers. It must not recreate those platforms without a verified gap.

## Logical planes
1. Product control plane — workspaces, members, roles, agent catalog, integrations, permissions, policy, budgets and approvals.
2. Agent framework plane — LangGraph graph definitions and agent behavior where supported.
3. Execution/deployment plane — prefer LangSmith Agent Server managed capabilities when plan, access, compatibility and cost are verified and approved. Keep a runtime adapter boundary.
4. Observability/evaluation plane — LangSmith tracing, run inspection, debugging and evaluations where available.
5. Integration plane — MCP, REST/OpenAPI, webhooks, provider SDKs and capability-aware adapters.
6. Infrastructure plane — Cloudflare for product UI/API, webhooks, identity integration, metadata, artifacts and supporting async tasks.
7. Governance plane — tenant isolation, authorization, approval, usage accounting, budgets, provider kill switches and audit.

## Responsibility boundaries
| Component | Provides | Avoid duplicating |
|---|---|---|
| LangGraph | Graph-based agent logic and orchestration framework | Graph semantics already provided |
| LangSmith Agent Server | Assistants, threads, runs, persistence, task queue, streaming, human review and supported MCP/A2A interfaces | Server-side run lifecycle, queue and persistence |
| LangSmith observability/evals | Tracing, debugging and evaluation | Existing trace/evaluation engine |
| Cloudflare | Product control plane, web/API, webhooks, metadata/artifacts, edge integration | Agent Server runtime by default |
| MCP | Standardized external tools/resources interface | Custom protocol implementation where SDK/server exists |
| Agentic Workspace | Unified UX, identity/workspace policy, capability registry, provider aggregation, audit, budgets, approvals and product-specific integrations | Provider/framework core functionality |

## Cloudflare mapping
Use services only when current plan, price, limits and semantics fit:
- Workers: product API, webhooks, OAuth callbacks and integration facade.
- D1: workspace metadata, integration references, policy, approvals, audit and external execution references.
- R2: private product artifacts and files where needed.
- Durable Objects: coordination only when required.
- Queues / Workflows: distinct product-side async work, not duplicate Agent Server queues.
- Pages / Workers Static Assets: browser UI.
- Workers AI: optional model provider after model, quota, quality and price verification.

## Capability-first decision flow
Discover existing feature → assess version/plan/cost/license/runtime/security → reuse → configure → integrate → upgrade (approval required for costs) → enhance via thin adapter → build only a verified missing capability.

## Deployment constraint
LangSmith Agent Server managed deployment may be simplest if account access and owner-approved cost permit. Self-hosted Agent Server may require API servers, queue workers, PostgreSQL, Redis and container infrastructure; do not assume it fits the no-VPS/no-Docker constraint. Verify official docs before selecting a mode.

## Non-goals
- Reimplementing LangGraph or LangSmith.
- Building a custom agent runtime before exhausting existing options.
- Duplicating Agent Server persistence, queues, checkpoints, streaming or human review.
- Unrestricted shell, arbitrary code execution or unauthenticated tools.
- Assuming paid features are included in free plans.
- Automatically provisioning or deploying production infrastructure.
