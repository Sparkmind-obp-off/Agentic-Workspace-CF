# Agentic Workspace CF

**Capability-first Agentic Workspace control plane on Cloudflare.** It governs agent runtimes (LangGraph / LangSmith Agent Server first) behind one workspace boundary — scoped API keys, approvals, audit, rate limits — and exposes them over **MCP** and **REST/OpenAPI**. It reuses mature platforms instead of rebuilding agent execution, persistence or tracing.

> Status (2026-11-29): control-plane MVP **deployed** to Cloudflare Pages + D1 and verified (56 tests, local workerd smoke test, production public-path checks). **Not production-ready**: OAuth, live LangGraph connection and owner bootstrap are pending.

## URLs
- Production: https://agentic-workspace-cf.pages.dev
- Health: `/health` · OpenAPI: `/openapi.json` · MCP: `POST /mcp` · Console: `/`
- GitHub: https://github.com/Sparkmind-obp-off/Agentic-Workspace-CF (branch `main`)

## Features
| Feature | Status |
|---|---|
| Workspace bootstrap (one-time, secret-guarded) | ✅ |
| Scoped, hashed, revocable API keys | ✅ |
| Agent catalog with per-agent runtime (`echo`, `langgraph`) | ✅ |
| Runs: idempotent submit, status, cancel, on-demand runtime refresh | ✅ |
| Human approvals with separation of duties | ✅ |
| Audit log, D1 rate limiting, secure headers | ✅ |
| MCP Streamable HTTP (stateless), 11 tools filtered by scope | ✅ |
| REST v1 + OpenAPI 3.1 | ✅ |
| Provider registry with cost/license/live config state | ✅ |
| LangGraph Agent Server adapter | 🟡 mock-tested; live needs paid plan approval |
| LangSmith tracing | ⛔ via Agent Server, owner account required |
| OAuth 2.1 for MCP / human SSO | ❌ next phase |
| R2 artifacts, Queues, Workflows, budgets | ❌ deferred |

## Data architecture
- **Storage:** Cloudflare D1 `agentic-workspace-cf-production` — tables `workspaces`, `api_keys` (SHA-256 hashes only), `agents`, `runs`, `approvals`, `audit_events`, `rate_buckets` (`migrations/0001_initial_schema.sql`).
- **Execution state** (threads, checkpoints) stays in the runtime; D1 keeps only `external_ref` and the last known status.
- **Flow:** client → auth → rate limit → `WorkspaceService` → D1 / runtime adapter → audit.

## Owner quick start (production)
1. Set a one-time bootstrap secret (≥24 chars) and redeploy:
   ```bash
   openssl rand -hex 24 | npx wrangler pages secret put BOOTSTRAP_TOKEN --project-name agentic-workspace-cf
   npx wrangler pages deploy dist --project-name agentic-workspace-cf --branch main
   ```
2. Bootstrap (returns the owner/admin key **once**):
   ```bash
   curl -X POST https://agentic-workspace-cf.pages.dev/api/v1/bootstrap \
     -H "x-bootstrap-token: <secret>" -H 'content-type: application/json' -d '{"name":"My Workspace"}'
   ```
3. Delete the bootstrap secret: `npx wrangler pages secret delete BOOTSTRAP_TOKEN --project-name agentic-workspace-cf`.
4. Create narrower keys for clients: `POST /api/v1/keys {"name":"assistant","scopes":["workspace:read","runs:read"]}`.
5. Open the console at `/` and paste a key (kept in memory only), or connect an MCP client (see `docs/integrations/MCP-INTEGRATION.md`).

Scopes: `workspace:read`, `agents:write`, `runs:read`, `runs:write`, `approvals:write`, `providers:read`, `audit:read`, `admin`.

## Development
```bash
npm ci
npm run verify                 # typecheck + tests + build
cp .dev.vars.example .dev.vars # set BOOTSTRAP_TOKEN
npm run db:migrate:local
pm2 start ecosystem.config.cjs # http://localhost:3000
```

## Deployment
- Platform: Cloudflare Pages (Functions) + D1, owner's account (BYOK), manual Wrangler deploys — no CI/CD.
- Stack: Hono 4.13 · @modelcontextprotocol/sdk 1.32.2 · Zod 4 · TypeScript · Vite · Vitest 5.
- Last deployed: 2026-11-29.

## Constraints
Rp0-first/BYOK; no paid plan or billing change without explicit owner approval; no VPS/Docker/Termux/local-machine dependency; browser-first; no GitHub Actions; no production migration/secret/domain change without approval; the owner's personal ChatGPT account is never a dev prerequisite.

## Documentation
- Audit: [2026-11-29 implementation audit](docs/audit/2026-11-29-implementation-audit.md) · [earlier capability audit](docs/audit/2026-11-30-capability-audit.md)
- [Architecture](docs/architecture.md) · [Roadmap](docs/roadmap.md) · [Security](docs/security.md) · [ADRs](docs/decisions/)
- Capabilities: [inventory](docs/capabilities/CAPABILITY-INVENTORY.md) · [matrix](docs/capabilities/CAPABILITY-MATRIX.md) · [research](docs/capabilities/PROVIDER-AND-FRAMEWORK-RESEARCH.md) · [opportunities](docs/capabilities/INTEGRATION-OPPORTUNITIES.md) · [build vs reuse](docs/capabilities/BUILD-VS-REUSE-DECISIONS.md)
- Integrations: [MCP](docs/integrations/MCP-INTEGRATION.md) · [REST](docs/integrations/REST-API-INTEGRATION.md) · [LangGraph](docs/integrations/LANGGRAPH-INTEGRATION.md) · [LangSmith](docs/integrations/LANGSMITH-INTEGRATION.md) · [Cloudflare](docs/integrations/CLOUDFLARE-INTEGRATION.md) · [Clients](docs/integrations/EXTERNAL-CLIENT-COMPATIBILITY.md)
- Governance: [versions](docs/governance/VERSION-AND-UPGRADE-POLICY.md) · [dependencies & security](docs/governance/DEPENDENCY-AND-SECURITY-POLICY.md) · [cost & license](docs/governance/PROVIDER-COST-AND-LICENSE-POLICY.md) · [decision log & verification](docs/governance/BUILD-AND-INTEGRATION-DECISIONS.md)
