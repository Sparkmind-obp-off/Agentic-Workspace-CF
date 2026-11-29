# Capability Inventory

Status legend: ✅ implemented & verified · 🟡 implemented, live unverified · 🟠 partial · 📄 documented only · ❌ missing · ⛔ blocked.
Last verified: 2026-11-29.

| Layer | Capability | Status | Source of capability | Code / evidence |
|---|---|---|---|---|
| Control plane | Workspace model + bootstrap | ✅ | BUILD (product-specific) | `src/application/workspace-service.ts`, `tests/http-mcp.test.ts` |
| Control plane | Agent catalog | ✅ | BUILD | `createAgent`, `listAgents` |
| Control plane | API keys (scoped, hashed, revocable) | ✅ | BUILD on Web Crypto | `src/security/auth.ts` |
| Control plane | Human identity / SSO / OAuth | 📄 | INTEGRATE later (Cloudflare Access or OAuth provider) | ADR 0004 |
| Control plane | Audit log | ✅ | BUILD on D1 | `audit_events` table |
| Control plane | Usage budgets / quotas | ❌ | — | roadmap P2 |
| Execution | Run lifecycle state machine | ✅ | BUILD (thin) | `src/domain/workflow.ts` |
| Execution | Agent execution, threads, checkpoints, HITL interrupts, streaming | 🟡 | INTEGRATE LangGraph Agent Server | `src/runtimes/langgraph.ts` (mock-tested) |
| Execution | Zero-cost diagnostic runtime | ✅ | BUILD | `src/runtimes/echo.ts` |
| Execution | Idempotent submission | ✅ | BUILD on D1 unique index | `idx_runs_idempotency` |
| Execution | Workspace-level approvals | ✅ | BUILD (product governance) | `decideApproval` |
| Execution | Background polling / async dispatch | 🟠 | Defer to Queues/Workflows | on-demand `refresh=true` only |
| Observability | Tracing / evals | ⛔ | REUSE LangSmith (via Agent Server) | requires owner account |
| Integration | MCP server (Streamable HTTP) | ✅ | REUSE `@modelcontextprotocol/sdk` | `src/interfaces/mcp.ts` |
| Integration | REST v1 + OpenAPI 3.1 | ✅ | REUSE Hono | `src/interfaces/http.ts`, `/openapi.json` |
| Integration | OAuth for MCP | 📄 | INTEGRATE `@cloudflare/workers-oauth-provider` | deferred |
| Integration | Provider registry | ✅ | BUILD (static facts + live config) | `src/application/provider-registry.ts` |
| Infrastructure | Hosting | ✅ | REUSE Cloudflare Pages Functions | deployed |
| Infrastructure | Metadata DB | ✅ | REUSE D1 | `migrations/0001_initial_schema.sql` |
| Infrastructure | Rate limiting | ✅ | BUILD on D1 | `src/security/rate-limit.ts` |
| Infrastructure | Artifacts | ❌ | R2 (DEFER) | — |
| Infrastructure | Async jobs | ❌ | Queues/Workflows (DEFER) | — |
| Inference | Models | ⛔ | Via Agent Server (BYOK) / Workers AI (DEFER) | — |
| UI | Browser console (Android-friendly) | 🟠 | BUILD (single page, CDN Tailwind) | `src/interfaces/ui.ts` |
