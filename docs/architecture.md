# Architecture

## Target system
A multi-tenant agent workspace whose control plane and execution runtime are hosted on Cloudflare-native services. The initial implementation is deliberately a small domain core; infrastructure is added incrementally behind interfaces.

## Logical planes
1. **Control plane** — workspaces, members, roles, agent definitions, workflow definitions, provider configuration, policy and approvals.
2. **Execution plane** — durable, asynchronous workflow runs; each run advances through bounded steps and persists checkpoints.
3. **Tool plane** — allowlisted tools exposed through typed adapters. External tools are disabled until configured and approved.
4. **Governance plane** — usage accounting, budgets, provider kill switches, audit events, approval decisions and tenant boundaries.
5. **Experience plane** — responsive web UI, REST API and MCP interface.

## Cloudflare mapping
| Capability | Preferred service | Responsibility |
|---|---|---|
| HTTP/API and bounded compute | Workers | REST endpoints and execution steps |
| Relational metadata | D1 | tenants, agents, workflows, runs, approvals, audit |
| Artifact storage | R2 | input/output files and execution artifacts |
| Coordination / per-entity serialization | Durable Objects | run coordination and concurrency controls |
| Durable asynchronous delivery | Queues | dispatching bounded execution jobs |
| Multi-step orchestration | Workflows | optional durable orchestration where its semantics and plan fit |
| Frontend | Workers Static Assets or Pages | browser-first workspace UI |
| Model inference | Workers AI or BYOK provider adapters | optional inference; never assume free or unlimited |

The exact service choice must be validated against current official Cloudflare documentation, plan limits, regional availability and pricing before implementation or provisioning. Do not treat all Cloudflare products as free.

## Execution model
- A workflow is a versioned graph/sequence of typed steps.
- Every run has an explicit state and monotonically increasing version.
- A step is bounded, idempotent where possible, and safe to retry.
- Persist checkpoint and audit event before dispatching the next step.
- External side effects require idempotency keys and policy checks.
- Approval-required steps pause in `waiting_approval`; they must not execute until an authorized approval is recorded.
- Failures are classified as retryable or terminal; retries are bounded and observable.
- Long-running work is decomposed into queue/workflow steps. No infinite process or unbounded Worker invocation.

## Initial domain state machine
`draft → queued → running → (waiting_approval ↔ running) → succeeded`
Terminal alternatives: `failed` and `cancelled`. Invalid transitions are rejected by the pure domain layer.

## Interfaces
- Persistence: repository interfaces, with D1 implementation later.
- Dispatch: queue adapter, with local deterministic fake for tests.
- Providers: model/tool adapters with explicit capability, timeout, budget and kill-switch policy.
- API: versioned REST endpoints.
- MCP: expose only explicitly authorized tools/resources; validate protocol compatibility before enabling.

## Multi-tenancy
Every tenant-owned record carries a workspace/tenant identifier. All reads and writes must scope by authenticated tenant. Never trust a tenant ID supplied by the browser without authorization checks.

## Non-goals for the first milestone
- Autonomous unrestricted browsing or shell access.
- Arbitrary code execution.
- Unbounded agent loops.
- Production provider calls or billing.
- Automated production migrations/deployment.
- LangGraph Server or external compute as a runtime dependency.
