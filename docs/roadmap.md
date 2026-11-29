# Roadmap and acceptance gates

## Phase 0 — repository foundation
- [x] Establish product constraints and target architecture.
- [x] Add pure workflow lifecycle model and tests.
- [x] Record MCP gateway and optional LangGraph runtime decision.
- [x] Add ChatGPT plan-boundary and Cloudflare MCP implementation guidance.
- [x] Add guarded native-default / optional LangGraph runtime selection contract.
- [ ] Verify tests and typecheck in a supported runtime.

## Phase 1 — secure integration foundation (priority)
- Implement Cloudflare Worker entrypoint and environment contracts.
- Implement remote MCP using Cloudflare Agents SDK `createMcpHandler` and the supported MCP SDK v2 version.
- Implement OAuth 2.1/resource-server integration and protected-resource metadata.
- Validate Host and Origin; add rate limits and workspace-scoped authorization.
- Implement a small read-only tool set backed by real application services.
- Define versioned REST API and OpenAPI contract sharing the same application services.
- Acceptance: MCP protocol tests, OAuth tests, authorization tests, origin validation tests, and REST/MCP contract tests pass. No unauthenticated write tools.

## Phase 2 — domain and persistence
- Define tenant, member, agent, workflow, run, step, approval, provider, budget and audit contracts.
- Add D1 schema and forward-only migrations.
- Add repository interfaces and D1 adapters.
- Add tenant-isolation and migration tests.
- Acceptance: deterministic tests pass; migrations tested against disposable local D1; no production DB touched.

## Phase 3 — execution runtime
- Add queue dispatch, bounded step executor, checkpoint persistence, retry policy and cancellation.
- Add Durable Object coordination only where concurrency semantics require it.
- Evaluate Workflows for multi-step durability using current official docs and pricing.
- Implement Cloudflare Native runtime adapter.
- Implement optional LangGraph Agent Server adapter with secure secret configuration, status mapping, and correlation IDs.
- Acceptance: native runtime works with LangGraph disabled; adapter tests cover configured/unconfigured states; duplicate delivery, retries, timeout, cancellation and crash-recovery tests pass.

## Phase 4 — governance and providers
- Add provider registry, BYOK secret references, budgets, usage ledger and kill switches.
- Add human approvals for sensitive tools.
- Enforce per-tool scopes for MCP and REST.
- Acceptance: disabled provider cannot be called; budget exhaustion blocks dispatch; secrets never appear in logs; unauthorized MCP writes are rejected.

## Phase 5 — premium web workspace
- Add responsive browser-first UI for Android and desktop browsers.
- Add workspace, agent, workflow, run, approval, provider, integration and audit screens.
- Add Integrations Center for MCP URL, API docs, LangGraph connection state and permissions.
- Acceptance: critical flows verified in a real browser; accessible and usable on narrow screens.

## Phase 6 — operations and release
- Add health/readiness endpoints, structured redacted logs, metrics and operational runbooks.
- Verify Cloudflare quotas, limits, pricing, data retention and regional behavior.
- Prepare manual Wrangler deployment guide and rollback plan.
- Verify ChatGPT connection only with an eligible account/workspace; do not claim Plus custom MCP support.
- Production remains blocked until explicit owner approval.

## Hard constraints
No VPS, external Linux host, desktop requirement, Docker, Termux, Cloudflare Containers, mandatory LangGraph Server, GitHub Actions, paid actor, prepaid billing, or paid resource without explicit approval. LangGraph Agent Server may be an optional external runtime only when explicitly configured and approved.
