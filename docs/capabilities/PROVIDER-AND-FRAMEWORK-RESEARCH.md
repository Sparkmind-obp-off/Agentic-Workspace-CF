# Provider and Framework Research

Research date: **2026-11-29**. Versions from `npm view <pkg> version` executed on that date. Pricing from the official pages linked. Anything not confirmed from a primary source is marked **UNVERIFIED**.

## Libraries (npm registry, verified)

| Package | Latest | Installed | License | Use | Decision |
|---|---|---|---|---|---|
| hono | 4.13.23 | 4.13.23 | MIT | HTTP routing, secure headers | ADOPT |
| @modelcontextprotocol/sdk | 1.32.2 | 1.32.2 | MIT | MCP server + Web-standard Streamable HTTP transport; supports protocol 2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05 | ADOPT |
| @modelcontextprotocol/server | 2.4.0 | — | Apache-2.0 | SDK v2 split package | EVALUATE (later migration) |
| @cfworker/json-schema | 4.1.7 | 4.1.7 | MIT | Workers-safe JSON Schema validator for MCP SDK (avoids Ajv `eval`) | ADOPT |
| zod | 4.6.7 | 4.6.7 | MIT | Input schemas (Cloudflare recommends ≥4.5.0 for memory) | ADOPT |
| agents (Cloudflare Agents SDK) | 0.34.1 | — | MIT | Stateful agents, `createMcpHandler` | DEFER |
| @cloudflare/workers-oauth-provider | 1.4.0 | — | MIT | OAuth 2.1 provider for remote MCP | DEFER (next phase) |
| @langchain/langgraph | 1.7.5 | — | MIT | Graph authoring (runs in Agent Server, not in this Worker) | INTEGRATE via HTTP |
| @langchain/langgraph-sdk | 1.17.0 | — | MIT | JS client for Agent Server | EVALUATE (adapter uses plain fetch to keep bundle small) |
| langsmith | 0.14.0 | — | MIT | Tracing client | DEFER (traces come from Agent Server) |
| wrangler | 4.169.1 | 4.169.1 | MIT OR Apache-2.0 | Build/deploy | ADOPT |
| @cloudflare/workers-types | 5.20261129.1 | 5.20261129.1 | MIT OR Apache-2.0 | Types (wrangler 4.169 peer requires v5) | ADOPT |
| vite | 8.4.0 | 6.4.6 | MIT | Bundling via @hono/vite-cloudflare-pages | ADOPT 6.x (see version policy) |
| vitest | 5.1.2 | 5.1.2 | MIT | Tests | UPGRADED from 2.1.9 (advisories) |
| typescript | 7.0.2 | 5.9.3 | Apache-2.0 | Typecheck | HOLD on 5.x (major upgrade not required) |

## Platforms

### Cloudflare Workers / Pages (verified: developers.cloudflare.com/workers/platform/limits/)
- Free: 100,000 requests/day, **10 ms CPU per request**, 50 subrequests/request, 128 MB memory, 64 MiB Worker size.
- Exceeding the free daily request limit returns Error 1027 (no automatic billing on Free plan).
- Fit: control-plane API and MCP endpoint (CPU-light, I/O-bound). Not a place for agent execution.

### Cloudflare D1 (verified: developers.cloudflare.com/d1/platform/pricing/)
- Free: 5M rows read/day, 100k rows written/day, 5 GB total, 10 databases. Limits fail queries rather than bill on Free.
- Account had 8 databases before this run; now 9 (≤10 free limit — **one slot left**).
- Design consequences: indexed queries, throttled `last_used_at` writes, opportunistic rate-bucket cleanup.

### LangSmith / Agent Server (verified: www.langchain.com/pricing)
- Developer: $0, 1 seat, up to 5k base traces/mo then pay-as-you-go; **Agent Server: N/A**.
- Plus: $39/seat/mo, 10k traces/mo, 1 Small Agent Server on serverless hosting included; extra usage metered in LSU ($1/LSU).
- Agent Server features: expose agent as MCP server, streaming, 30+ API endpoints incl. state/memory, cron, auth.
- Naming: "LangSmith Deployment" renamed "LangSmith Agent Server" (langchain.com/langsmith/agent-server).
- Self-hosted / hybrid: Enterprise. **Conclusion: managed Agent Server requires a paid plan → owner approval required.**

### OpenAI ChatGPT custom MCP (help.openai.com/en/articles/12584461)
- Official article snippet (search result, 2026-11-29): "Custom MCP server connections and full MCP support are available for ChatGPT **Business and Enterprise/Edu** customers on ChatGPT web."
- Several third-party articles (Nov 2026) claim Plus/Pro access via Developer Mode → **UNVERIFIED** against official text; do not rely on it.
- ChatGPT Free: not supported per all sources found.

## Endpoints used by the LangGraph adapter (UNVERIFIED live)
`POST /threads`, `POST /threads/{id}/runs`, `GET /threads/{id}/runs/{run_id}`, `GET /threads/{id}/state`, `POST /threads/{id}/runs/{run_id}/cancel`, `GET /ok`, header `X-Api-Key`. Based on the LangGraph Server API as previously documented; confirm against the deployment's `/docs` before enabling.
