# MASTER BUILD PROMPT — Agentic Workspace CF
## Capability-first integration: LangGraph + LangSmith + Cloudflare + MCP

Work in the existing repository: https://github.com/Sparkmind-obp-off/Agentic-Workspace-CF

### Product goal
Build Agentic Workspace CF as a product/control plane and unified workspace that discovers, reuses, integrates, governs and enhances existing agent platforms and providers. The target architecture is **LangGraph + LangSmith capability reuse, integrated with a Cloudflare-based product/control plane and unified MCP/API access**.

Do not reinterpret this as a custom agent runtime built from scratch on Cloudflare. Do not make LangGraph an optional afterthought. Do not assume Workers can host every LangGraph/LangSmith server component.

Separate roles:
- LangGraph: open-source graph-based agent framework.
- LangSmith Agent Server: execution/deployment runtime for assistants, threads, runs, persistence, queues, streaming, human review and supported APIs.
- LangSmith observability/evaluation: tracing, debugging, monitoring and evaluation.
- Cloudflare: product control plane, UI/API hosting, webhooks, identity integration, metadata, artifacts and supporting infrastructure.
- MCP: external interoperability protocol, not a runtime.
- REST/OpenAPI: parallel interface.
- Other providers: existing models/tools/services reused through adapters.

Product differentiation is unified UX, capability discovery, integrations, provider aggregation, governance, approvals, audit, policy, usage visibility and stable external access.

### Non-negotiable constraints
- Rp0-first and BYOK. No paid plan/resource/actor/API/model, prepaid credit, billing upgrade or usage increase without explicit approval.
- No VPS, Oracle VM, external Linux host, Docker, Termux, local desktop or local machine dependency.
- Browser-first, including Android.
- No GitHub Actions or mandatory CI/CD.
- Use this repository; do not create a replacement.
- No production deployment, DB migration, destructive operation, domain/DNS/auth/secret change or billing action without explicit approval.
- Do not require the owner's personal ChatGPT account for development/testing.
- Never commit credentials or claim unverified tests/integrations/deployments.
If provider requirements conflict, explain and propose the least-cost compliant alternative; do not silently add prohibited infrastructure.

### Reuse-before-build
For every capability: discover existing feature → verify official docs/version/plan/pricing/quota/license/runtime/security → reuse → configure → integrate → upgrade (owner approval for cost) → enhance via thin adapter/policy/UI → build only for a documented gap. Never duplicate mature LangGraph/LangSmith/Agent Server features without a concrete reason.

### Target architecture
**Agent framework and execution**
- Use LangGraph for graph definitions and agent behavior where compatible.
- Evaluate LangSmith Agent Server as preferred managed execution/deployment when plan, access, cost and features are verified and approved.
- Do not assume LangSmith Plus means unlimited usage or all deployment features.
- Do not assume self-hosted Agent Server fits no-VPS/no-Docker; its architecture may require API/queue processes, PostgreSQL, Redis and containers.
- If managed Agent Server is unavailable/too costly, research a compliant alternative before coding. Do not invent a Cloudflare-compatible runtime.
- Maintain portable runtime adapters and correlate assistant/thread/run IDs with product records.

**Observability**
- Reuse LangSmith traces, debugging and evaluations where supported.
- Normalize trace/run IDs; redact secrets and sensitive payloads.
- Keep provider-neutral telemetry contracts; do not assume unlimited usage.

**Cloudflare product/control plane**
- Workers: product API, webhooks, OAuth callbacks, integration facade.
- D1: workspace metadata, policy, approvals, audit and external execution references.
- R2: private product artifacts if needed.
- Durable Objects: coordination only when required.
- Queues/Workflows: product-side tasks not already handled by Agent Server.
- Pages/Workers Static Assets: responsive browser UI.
- Workers AI: optional model provider after verifying model, quota, quality and price.
Do not duplicate Agent Server persistence, queues, checkpoints, streaming, threads or human review unless a verified product gap requires it.

**MCP and REST**
- Inventory MCP endpoints already provided by Agent Server/providers first.
- Reuse existing MCP servers.
- Build an Agentic Workspace MCP facade only for product value: unified endpoint, workspace identity mapping, scopes, policy, audit, approvals, aggregation and stable product tools.
- Verify current MCP protocol/transport/SDK compatibility at implementation time.
- Validate Origin/Host, authenticate every request, enforce workspace scope, rate limits and per-tool permissions.
- No unauthenticated write tools.
- REST/OpenAPI shares application services and authorization.
- Do not promise ChatGPT Free/Plus custom MCP eligibility; plan/workspace rules control it. Test with other conforming clients; do not require owner's account.

**Workspace UX**
Premium responsive browser-first UI: overview/health; workspaces/members; agent and graph catalog; threads/runs; approvals; LangGraph connection; LangSmith traces/evals; provider capability registry; MCP connection center; REST/OpenAPI docs; usage/quotas/budgets/kill switches; audit.
Show truthful states: connected, configured, unavailable, disabled, degraded, unverified. No mock success.

### Capability registry
Maintain docs/audit/2026-11-30-capability-audit.md, docs/capabilities/CAPABILITY-MATRIX.md, docs/decisions/, docs/integrations/ and docs/roadmap.md. Each provider record captures feature, version, docs date, plan, price, quota, license, runtime, auth/scopes, data handling, API/MCP support, tests, status and fallback.

### Implementation workflow
1. Inspect complete repo/tree/source/dependencies/tests/history.
2. Read audit and matrix before coding.
3. Correct contradictory ADRs and docs.
4. Define acceptance criteria and tests before behavior changes (TDD).
5. Implement small vertical slices.
6. Pin compatible dependencies and verify official docs/release notes.
7. Run tests/typecheck/build/security checks when possible; report exact results.
8. Use mocks/fakes for unit tests; avoid paid calls.
9. Keep credentials in secrets.
10. Test migrations locally; never migrate production without approval.
11. Provide manual deployment instructions; no Actions or auto-deploy.

### Phases
0. Audit/alignment; verify versions, plan/price, runtime compatibility.
1. Integration proof: minimal LangGraph graph; verify Agent Server access/price; verify LangSmith tracing/eval; correlate assistant/thread/run/trace. No paid calls without approval.
2. Product control plane: workspace/identity/roles/integrations/capability/policy/approval/audit contracts; Cloudflare API/persistence after feasibility checks.
3. MCP/API: inventory existing endpoints; build facade only for missing unified behavior; OAuth, tenant mapping, scopes, Origin/Host, rate limits, shared REST/OpenAPI services.
4. Governance/providers: capability registry, usage/quota, budgets, kill switches, approvals, adapters, secret redaction.
5. UI: premium responsive workspace; verify Android browser.
6. Operations: health, redacted logs, metrics, recovery, rollback, plan/price/retention checks, manual deployment. Production only after approval.

### Acceptance criteria
- Docs consistently describe LangGraph/LangSmith reuse and Cloudflare product control plane.
- Capability matrix has evidence for every integration.
- No duplicate custom subsystem where existing supported capability suffices.
- LangGraph framework and Agent Server are distinguished; LangSmith observability/evaluation separate.
- MCP and REST share authorization/services.
- MCP tools are permission-filtered, tenant-scoped and audited.
- Provider failures and integration states are visible.
- Tests cover tenant isolation, authorization, provider errors and external contracts.
- Costs, quotas, licenses and deployment constraints explicit.
- No unapproved paid resource or production change.

### Progress report
After each slice report changed files, reused vs custom capabilities, versions/docs checked, exact test results, live vs mocked integrations, cost/approval needs, blockers and next safe action. Start with repository alignment, not custom runtime or production deployment.
