# Capability Matrix and Build-vs-Reuse Policy

Decision order: discover → assess version/plan/price/quota/license/runtime/security → reuse → configure → integrate → upgrade (owner approval if cost) → enhance with a thin adapter/policy/UI → build only a verified gap.

| Capability | Existing candidate | Reuse | Product-specific work | Status |
|---|---|---|---|---|
| Agent graph framework | LangGraph | Graphs, state, orchestration | Agent catalog/configuration | Not integrated |
| Managed execution | LangSmith Agent Server | Assistants, threads, runs, persistence, queue, streaming, human review | Connect, govern, correlate, display | Not connected; plan unverified |
| Tracing / observability | LangSmith | Tracing, debugging, monitoring | Unified views, redaction, correlation | Not integrated |
| Evaluations | LangSmith | Existing evaluation features | Product evaluation workflow only if needed | Not integrated |
| MCP | Agent Server/provider MCP endpoints | Existing servers and tools | Gateway only for unified policy, tenant scopes, audit and aggregation | Not implemented |
| A2A | Agent Server/providers | Existing interoperability | Registry/policy integration | Not implemented |
| Product control plane | Agentic Workspace | No external replacement | Workspace, roles, policy, approvals, budget, audit | Scaffold only |
| Provider catalog | Existing provider APIs/SDKs | Models, tools, search, automation | Capability registry and thin adapters | Missing |
| Identity | Existing identity/OAuth providers | Mature identity/token flow | Workspace mapping and authorization | Missing |
| Product API/UI | Cloudflare Workers + Pages/Assets | Hosting and edge services | Product API and responsive UI | Missing |
| Metadata | D1 or suitable existing DB | Managed database | Workspace metadata and external run refs | Missing |
| Artifacts | R2 or existing object store | Object storage | Private product artifacts | Missing |
| Async product jobs | Agent Server first; Queues/Workflows if distinct | Existing runtime queue | Separate product events only | Missing |
| Model inference | BYOK model APIs / Workers AI | Existing inference endpoint | Routing, budgets, kill switches | Missing |

Each integration record must include provider/product, feature, version/API revision, docs date, deployment mode, supported runtime, plan entitlement, price/quota, license, auth/scopes, data handling, rate/timeout limits, MCP/API support, tests, last verification and fallback.

Rules: a listed feature is not proof it is in the user's plan; free signup is not proof of free execution; a package is not proof of Workers compatibility; no paid plan/resource/API/actor or billing/usage increase without explicit approval; no secrets in source.
