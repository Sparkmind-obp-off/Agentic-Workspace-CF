# Roadmap and acceptance gates

## Phase 0 — repository foundation
- [x] Establish product constraints and target architecture.
- [x] Add pure workflow lifecycle model and tests.
- [ ] Verify tests and typecheck in a supported runtime.
- [ ] Add contribution and local development guidance.

## Phase 1 — domain and persistence
- Define tenant, member, agent, workflow, run, step, approval, provider, budget and audit contracts.
- Add D1 schema and forward-only migrations.
- Add repository interfaces and D1 adapters.
- Add tenant-isolation and migration tests.
- Acceptance: deterministic tests pass; migrations tested against disposable local D1; no production DB touched.

## Phase 2 — execution runtime
- Add queue dispatch, bounded step executor, checkpoint persistence, retry policy and cancellation.
- Add Durable Object coordination only where concurrency semantics require it.
- Evaluate Workflows for multi-step durability using current official docs and pricing.
- Acceptance: duplicate delivery, retries, timeout, cancellation and crash-recovery tests pass.

## Phase 3 — governance and providers
- Add provider registry, BYOK secret references, budgets, usage ledger and kill switches.
- Add human approvals for sensitive tools.
- Acceptance: disabled provider cannot be called; budget exhaustion blocks dispatch; secrets never appear in logs.

## Phase 4 — REST and MCP
- Add versioned REST API and OpenAPI contract.
- Add MCP server surface with strict tool allowlists and auth.
- Acceptance: contract tests, authorization tests and protocol compatibility tests pass.

## Phase 5 — web workspace
- Add responsive browser-first UI for Android and desktop browsers.
- Add workspace, agent, workflow, run, approval, provider and audit screens.
- Acceptance: critical flows verified in a real browser; accessible and usable on narrow screens.

## Phase 6 — operations and release
- Add health/readiness endpoints, structured redacted logs, metrics and operational runbooks.
- Verify Cloudflare quotas, limits, pricing, data retention and regional behavior.
- Prepare manual Wrangler deployment guide and rollback plan.
- Production remains blocked until explicit owner approval.

## Hard constraints
No VPS, external Linux host, desktop requirement, Docker, Termux, Cloudflare Containers, LangGraph Server, GitHub Actions, paid actor, prepaid billing, or paid resource without explicit approval.
