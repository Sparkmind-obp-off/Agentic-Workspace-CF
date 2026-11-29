# Capability Matrix and Build-vs-Reuse Policy

Decision order: **REUSE → CONFIGURE → INTEGRATE → UPGRADE → ENHANCE → BUILD**, with DEFER/REJECT for out-of-scope or unsuitable options. Every BUILD needs evidence (see `BUILD-VS-REUSE-DECISIONS.md`).

| Capability | Candidate | Decision | Cost model | Status (2026-11-29) |
|---|---|---|---|---|
| Agent graph framework | LangGraph (MIT) | INTEGRATE (inside Agent Server) | free OSS | Adapter ready; graph not authored here |
| Managed execution | LangSmith Agent Server | INTEGRATE | Plus plan: $39/seat/mo + usage | 🟡 adapter mock-tested; ⛔ owner approval |
| Tracing / evals | LangSmith | REUSE | Developer: 5k traces/mo free, then PAYG | ⛔ not connected |
| MCP protocol | `@modelcontextprotocol/sdk` 1.32.2 (MIT) | REUSE | free | ✅ |
| MCP on Agent Server | Agent Server MCP endpoint | REUSE directly (optional) | Plus | not used yet |
| HTTP framework | Hono 4.13.23 (MIT) | REUSE | free | ✅ |
| Validation | Zod 4.6.7 (MIT) | REUSE | free | ✅ |
| Hosting | Cloudflare Pages Functions | REUSE | Free: 100k req/day, 10 ms CPU | ✅ deployed |
| Metadata | Cloudflare D1 | REUSE | Free: 5M reads/day, 100k writes/day, 5 GB | ✅ |
| Rate limiting | D1 fixed window | BUILD (thin) | within D1 quota | ✅ |
| Approvals / audit / scopes | — | BUILD (product differentiator) | — | ✅ |
| OAuth for MCP | `@cloudflare/workers-oauth-provider` 1.4.0 (MIT) | DEFER → INTEGRATE | free lib; needs KV (BYOK only) or D1 adaptation | 📄 |
| Cloudflare Agents SDK | `agents` 0.34.1 (MIT) | DEFER | free | not needed for stateless MCP |
| Artifacts | R2 | DEFER | Free tier then usage | — |
| Async jobs | Queues / Workflows | DEFER | Free-tier limits apply | — |
| Inference | Workers AI | DEFER | daily free allocation then usage | — |
| Self-hosted Agent Server | Docker + Postgres + Redis | REJECT (for now) | needs VPS/containers | violates no-VPS/no-Docker |

Rules: a listed feature is not proof of plan entitlement; a free signup is not proof of free execution; a package is not proof of Workers compatibility; no paid plan/resource/billing increase without explicit owner approval; no secrets in source.
