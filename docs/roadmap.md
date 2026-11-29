# Roadmap and acceptance gates

## Phase 0 — capability audit and architecture alignment
- [x] Audit existing repository and record current implementation gaps.
- [x] Correct product direction to capability-first LangGraph/LangSmith reuse with Cloudflare product control plane.
- [x] Create capability matrix and build-vs-reuse policy.
- [ ] Verify current LangGraph, LangSmith Agent Server and LangSmith plan entitlements, pricing and deployment options.
- [ ] Verify language/runtime compatibility for chosen LangGraph integration.
- [ ] Verify Cloudflare plan limits/pricing for required product services.
- [ ] Execute existing tests and typecheck in a supported runtime.

## Phase 1 — integration feasibility proof
- [ ] Build a minimal LangGraph agent using a supported framework version.
- [ ] Verify execution path: managed LangSmith Agent Server if eligible and approved; otherwise document a compliant alternative.
- [ ] Verify LangSmith tracing/evaluation capability and plan access.
- [ ] Record assistant/thread/run/trace identifiers and failure handling.
- [ ] No paid calls or account/billing changes without explicit owner approval.

## Phase 2 — product control plane
- [ ] Define workspace, identity, role, integration, capability, policy, approval and audit contracts.
- [ ] Select/reuse identity provider after compatibility and cost audit.
- [ ] Implement Cloudflare Worker/API skeleton only after plan and dependency checks.
- [ ] Add product metadata persistence and private artifact storage only where needed.
- [ ] Avoid duplicating Agent Server persistence, queues and checkpoint storage.

## Phase 3 — MCP and REST integration
- [ ] Inventory existing MCP endpoints exposed by Agent Server and providers.
- [ ] Implement unified MCP gateway/facade only for missing product-specific capabilities.
- [ ] Implement OAuth/resource authorization, tenant mapping, per-tool scopes, Origin/Host validation and rate limits.
- [ ] Add REST/OpenAPI over the same application services.
- [ ] Verify compatible MCP protocol revision and clients.
- [ ] Test read tools first; write tools require explicit policy and approval.

## Phase 4 — capability registry and governance
- [ ] Add provider/platform registry with feature, version, plan, pricing, quotas, license, runtime, auth and fallback data.
- [ ] Add usage visibility, budgets, kill switches and approval policies.
- [ ] Add model/tool adapters only where providers offer verified supported interfaces.
- [ ] Verify tenant isolation and secret redaction.

## Phase 5 — premium workspace UI
- [ ] Build responsive browser-first UI for Android and desktop browsers.
- [ ] Add overview, agent catalog, graph catalog, threads/runs, traces/evals, approvals, integrations, MCP, API docs, usage and audit screens.
- [ ] Show actual connection state; never display mock integrations as connected.
- [ ] Verify accessibility and narrow-screen operation.

## Phase 6 — operations and release
- [ ] Add health/readiness, redacted logs, metrics, recovery and rollback runbooks.
- [ ] Verify quotas, plan limits, pricing, retention and regional behavior.
- [ ] Prepare manual deployment guide; no GitHub Actions or mandatory CI/CD.
- [ ] Verify ChatGPT custom MCP only with an eligible account/workspace; use other conforming clients for independent testing.
- [ ] Production remains blocked until explicit owner approval.

## Hard constraints
Rp0-first/BYOK. No paid plan, actor, API, resource, billing upgrade, prepaid credit or usage increase without explicit approval. No VPS, Oracle VM, external Linux host, Docker, Termux, local desktop requirement, GitHub Actions or automatic production changes. Never require the owner's personal ChatGPT account for development.
