# Integration Opportunities (prioritised)

| Priority | Opportunity | Value | Cost | Effort | Prerequisite |
|---|---|---|---|---|---|
| P1 | LangSmith Agent Server live connection (adapter exists) | Real agent execution, checkpoints, HITL, traces | Plus plan ($39/seat/mo + usage) | Low: set 3 vars/secrets, create `langgraph` agent | Owner approval |
| P1 | OAuth 2.1 for MCP via `@cloudflare/workers-oauth-provider` | Compatibility with clients that require OAuth (incl. ChatGPT eligible plans) | Free library; storage adapter needed (KV not allowed on hosted deploy; BYOK can use KV) | Medium | Identity provider choice |
| P2 | Background dispatch via Cloudflare Queues | Non-blocking submits, retries | Free-tier limits (verify) | Medium | Plan check |
| P2 | Cloudflare Workflows for durable product-side steps | Approval timeouts, reminders | Free-tier limits (verify) | Medium | — |
| P2 | R2 artifacts | Store run outputs > row size | Free tier then usage | Low | Use case |
| P2 | Cloudflare Access in front of `/` console | Human SSO without custom auth | Free for small teams (UNVERIFIED current limits) | Low | Domain |
| P3 | Workers AI as optional inference provider | Zero-key small-model tasks | Daily free allocation then usage | Low | Budget approval |
| P3 | Agent Server's native MCP endpoint as upstream tool source | Reuse agent tools without re-wrapping | Plus | Medium | P1 |
| P3 | Webhooks (Agent Server run completion → `/api/v1/webhooks`) | Push instead of poll | Free | Medium | Signature verification design |

Not pursued: self-hosted Agent Server (Docker/Postgres/Redis violate constraints); custom agent runtime on Workers (duplicates Agent Server); custom tracing (duplicates LangSmith).
