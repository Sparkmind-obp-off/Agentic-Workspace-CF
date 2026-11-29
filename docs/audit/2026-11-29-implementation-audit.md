# Repository Audit & Implementation Record — 2026-11-29

Baseline commit: `7afc54e` (main). Auditor: autonomous engineering run. Evidence = commands actually executed in the sandbox (Node 22.23.4, wrangler 4.169.1).

> Note: the earlier audit file is dated 2026-11-30 although it was committed before this run (system date 2026-11-29). Its findings were re-verified here rather than trusted.

## 1. Baseline (before this run)

| Area | Finding | Evidence |
|---|---|---|
| Source | 2 files: `src/domain/workflow.ts`, `src/application/runtime-routing.ts` | `find src` |
| Tests | 2 suites, **10/10 passed** (previously documented as "not executed") | `npx vitest run` |
| Typecheck | Clean | `npx tsc --noEmit` exit 0 |
| Dependencies | `typescript`, `vitest@2.1.9` only | `package.json` |
| Worker / Wrangler / D1 / MCP / REST / UI | **Absent** — documentation only | file listing |
| Docs | Extensive, partly contradictory (ADR 0001 superseded; MCP guide recommended `agents` + `@modelcontextprotocol/server@2.x`) | `docs/` |
| Security | Requirements documented; nothing implemented | — |
| Deployment | None | no `wrangler.jsonc` |

## 2. Status classification (after this run)

| # | Category | Items |
|---|---|---|
| 1 | **Implemented and verified** (unit/integration tests + local workerd/D1 smoke + production public checks) | Workflow state machine (incl. pre-dispatch approval gate); API-key auth (SHA-256 hashed, revocable, fail-closed); scope authorization; workspace isolation at repository boundary; D1-backed fixed-window rate limiting; idempotent run submission; human approvals with separation of duties; audit log; REST v1; OpenAPI 3.1 document; MCP Streamable HTTP (stateless, JSON responses) with scope-filtered tools; Origin validation; secure headers; one-time bootstrap guarded by secret; echo diagnostic runtime; provider registry with live configuration state; D1 schema + migration; Cloudflare Pages deployment with D1 binding |
| 2 | **Implemented, not verified live** | LangGraph Agent Server adapter (verified only against a mocked HTTP API; no real deployment/key available); authenticated production flows (verified on local workerd + local D1, not on production because bootstrap is owner-controlled) |
| 3 | **Partially implemented** | Console UI (overview, submit, approvals, runs, providers — no agent/key management screens); runtime polling (on-demand `refresh=true`, no background poller) |
| 4 | **Documented, not implemented** | OAuth 2.1 / MCP authorization profile; R2 artifacts; Queues/Workflows; LangSmith direct tracing from the Worker; streaming |
| 5 | **Missing** | Multi-user identity (humans), per-workspace budgets/quotas, data-retention jobs, webhooks |
| 6 | **Deprecated / corrected** | ADR 0001 native runtime (already superseded); previous MCP guide's dependency choice replaced by ADR 0004; vitest 2.x (security advisories) upgraded to 5.1.2 |
| 7 | **Blocked** | LangGraph/LangSmith live integration (requires LangSmith Plus — paid, owner approval); ChatGPT custom MCP (plan-gated, owner account not a dev prerequisite); production bootstrap (owner must set `BOOTSTRAP_TOKEN`) |

## 3. Architectural contradictions found and resolved

1. Docs claimed tests were not executed → they were executable and passed; recorded.
2. MCP guide prescribed `agents` + `@modelcontextprotocol/server@2.3.1`; the stable, widely used `@modelcontextprotocol/sdk@1.32.2` ships a Web-standard Streamable HTTP transport that runs in Workers without the Agents SDK → ADR 0004.
3. Roadmap required "verify before building a gateway" — verified: LangSmith Agent Server can expose agents as MCP (pricing page), but it cannot provide workspace-level policy/approvals/audit across runtimes → thin product gateway built, Agent Server MCP remains reusable directly.
4. `runtime-routing.ts` was flagged for redesign → kept (tests intact) and reused as the URL/enablement guard inside `LangGraphRuntime`; runtime selection is now per-agent via a registry.

## 4. Verification log

See `docs/governance/BUILD-AND-INTEGRATION-DECISIONS.md#verification` for exact commands and results.
