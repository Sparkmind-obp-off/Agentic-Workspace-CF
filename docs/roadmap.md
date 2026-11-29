# Roadmap and acceptance gates

## Phase 0 — audit and alignment ✅
- [x] Repository audit (`docs/audit/2026-11-29-implementation-audit.md`)
- [x] Capability inventory, matrix, research, build-vs-reuse decisions
- [x] Verified LangSmith/Agent Server pricing, Cloudflare free-tier limits, ChatGPT MCP plan statement
- [x] Tests and typecheck executed (baseline 10/10)

## Phase 1 — control plane MVP ✅ (deployed 2026-11-29)
- [x] D1 schema, repository port, D1 + memory implementations
- [x] Hashed scoped API keys, bootstrap, rate limiting, audit
- [x] Agents, runs (idempotent), approvals (separation of duties), cancellation
- [x] REST v1 + OpenAPI 3.1, MCP Streamable HTTP with scope-filtered tools
- [x] Echo runtime; LangGraph Agent Server adapter (mock-tested)
- [x] Console UI (minimal), Cloudflare Pages + D1 deployment (BYOK)
- [ ] **Owner:** set `BOOTSTRAP_TOKEN`, bootstrap, store owner key, delete the secret

## Phase 2 — live runtime (requires owner approval: paid)
- [ ] Approve LangSmith Plus; deploy a LangGraph graph to Agent Server
- [ ] Configure `LANGGRAPH_ENABLED`, `LANGGRAPH_BASE_URL`, `LANGSMITH_API_KEY`; verify `/api/v1/runtimes`
- [ ] Map Agent Server interrupts to workspace approvals (resume on approve)
- [ ] Background status sync (Queues or Agent Server webhooks with signature verification)

## Phase 3 — identity and OAuth
- [ ] OAuth 2.1 for MCP (`@cloudflare/workers-oauth-provider`, D1 storage), protected-resource metadata
- [ ] Human sign-in for the console (Cloudflare Access or OAuth), keys bound to users
- [ ] Test with OAuth-requiring MCP clients

## Phase 4 — governance depth
- [ ] Per-workspace budgets/quotas and provider kill switches
- [ ] Data retention for runs/audit; export
- [ ] Multi-workspace administration

## Phase 5 — product UI
- [ ] Agent/key management screens, run detail, audit viewer, accessibility pass

## Hard constraints
Rp0-first/BYOK; no paid plan or billing change without explicit approval; no VPS/Docker/Termux/local-machine dependency; no GitHub Actions; no production migration, secret or domain change without approval; never require the owner's personal ChatGPT account.
