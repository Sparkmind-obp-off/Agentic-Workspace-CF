# Agentic Workspace CF

**Full Native Cloudflare Agentic Runtime Platform** — a Cloudflare-native, BYOK-first workspace for defining, governing, and executing agent workflows.

> Status: foundation scaffold. Not production-ready; no deployment or live provider calls are enabled.

## Product principles
- Cloudflare-native runtime: Workers, D1, R2, Durable Objects, Queues and Workflows where justified.
- No VPS, external Linux host, Docker, Termux, Cloudflare Containers, or LangGraph Server prerequisite.
- Rp0-first and BYOK: no paid provider, paid actor, billing upgrade, or prepaid credit without explicit owner approval.
- Async, step-based execution with durable checkpoints; never assume a Worker can run indefinitely.
- Human approval gates for sensitive actions and production changes.
- Browser-first operation, including Android browsers.
- Manual Wrangler deployment; no GitHub Actions or mandatory CI/CD.

## Current scope
This repository starts with the domain contract and deterministic workflow state machine. Infrastructure adapters, persistence, API, MCP, UI, security hardening, and deployment are staged behind documented gates.

## Repository map
- `docs/architecture.md` — target architecture and runtime boundaries
- `docs/security.md` — threat model and security requirements
- `docs/roadmap.md` — implementation phases and acceptance gates
- `docs/decisions/0001-cloudflare-native-runtime.md` — architecture decision record
- `src/domain/workflow.ts` — pure workflow transition model
- `tests/workflow.test.ts` — domain behavior tests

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
