# Agentic Workspace CF

**Full Native Cloudflare Agentic Runtime Platform** — a Cloudflare-native, BYOK-first workspace for defining, governing, and executing agent workflows, with remote MCP and REST integration.

> Status: early foundation scaffold. Not production-ready. No deployment, OAuth provider, live MCP endpoint, or live provider calls are enabled.

## Product principles
- Cloudflare-native runtime: Workers, D1, R2, Durable Objects, Queues and Workflows where justified.
- Remote MCP over Streamable HTTP is a first-class integration target.
- REST API + OpenAPI remains a parallel integration path.
- Cloudflare Native is the default runtime; LangGraph Agent Server is optional.
- No VPS, external Linux host, Docker, Termux, Cloudflare Containers, or mandatory LangGraph Server prerequisite.
- Rp0-first and BYOK: no paid provider, paid actor, billing upgrade, or prepaid credit without explicit owner approval.
- Async, step-based execution with durable checkpoints; never assume a Worker can run indefinitely.
- Human approval gates for sensitive actions and production changes.
- Browser-first operation, including Android browsers.
- Manual Wrangler deployment; no GitHub Actions or mandatory CI/CD.

## Integration plan
- `docs/integrations/mcp-chatgpt-langgraph.md` — MCP, ChatGPT plan boundaries, LangGraph adapter, auth and acceptance criteria.
- `docs/decisions/0002-mcp-gateway-langgraph-runtime.md` — decision to centralize MCP/REST governance and keep LangGraph optional.
- ChatGPT custom MCP access is controlled by OpenAI plan/workspace eligibility. The existence of this repository's MCP endpoint cannot grant account entitlements. See the official [OpenAI custom MCP documentation](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt).
- A LangGraph/LangSmith deployment is an external optional runtime and may have separate usage or hosting costs.

## Current implementation
- `src/domain/workflow.ts` — pure workflow transition model.
- `src/application/runtime-routing.ts` — guarded native-default / optional LangGraph runtime selection.
- `tests/workflow.test.ts` — workflow behavior tests.
- `tests/runtime-routing.test.ts` — runtime selection tests (execution not yet verified in this environment).

MCP transport, OAuth, REST handlers, persistence, UI, security hardening, and deployment remain to be implemented and verified. Do not treat the target integration documents as proof of a live endpoint.

## Development
Requires Node.js 20+.

```sh
npm install
npm test
npm run typecheck
```

## Deployment
Deployment is intentionally not automated. Before any Cloudflare resource creation, migration, secret change, billing change, or production deployment:
1. Verify current Cloudflare product limits and pricing from official documentation.
2. Confirm the target account and environment.
3. Obtain explicit owner approval.
4. Use Wrangler manually and record the resulting resource IDs and verification evidence.

See [docs/roadmap.md](docs/roadmap.md) for gates.
