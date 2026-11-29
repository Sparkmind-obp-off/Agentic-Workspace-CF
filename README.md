# Agentic Workspace CF

**Capability-first Agentic Workspace** — a product/control plane reusing LangGraph, LangSmith Agent Server, LangSmith observability/evaluation, Cloudflare and existing providers instead of rebuilding mature subsystems.

> Status: early scaffold. Not production-ready. No live LangGraph/LangSmith connection, MCP endpoint, OAuth, REST API, UI or deployment is verified.

## Product architecture
- **LangGraph**: agent graph framework and workflow behavior.
- **LangSmith Agent Server**: preferred managed execution/deployment option when plan, access, compatibility and cost are verified and approved.
- **LangSmith**: tracing, observability, debugging and evaluations where available.
- **Cloudflare**: product control plane, API/UI hosting, webhooks, metadata, artifacts and supporting infrastructure.
- **MCP + REST/OpenAPI**: external access interfaces with shared authentication, tenant authorization, policy and audit.
- **External providers**: reused through capability-aware adapters.

Cloudflare is not automatically the agent execution runtime. Do not build a replacement LangGraph/Agent Server or duplicate persistence, queues, checkpoints, streaming and human-review features without a verified reason.

## Engineering principle
**Discover → Assess → Reuse → Configure → Integrate → Upgrade → Enhance → Build only what is missing.**

Assess version, plan entitlement, price, quota, license, runtime compatibility, security and fallback before use.

## Owner constraints
- Rp0-first and BYOK. No paid plan, resource, API, actor, billing upgrade or prepaid credit without explicit approval.
- No VPS, Oracle VM, external Linux host, Docker, Termux or desktop/local-machine prerequisite.
- Browser-first, including Android.
- No GitHub Actions or mandatory CI/CD.
- No production deployment, migration, secret/domain/auth change or destructive operation without explicit approval.
- Never require the owner's personal ChatGPT account for development/testing.

## Audit and build documents
- [Capability audit](docs/audit/2026-11-30-capability-audit.md)
- [Capability matrix](docs/capability-matrix.md)
- [Master build prompt](docs/MASTER-BUILD-PROMPT.md)
- [Architecture](docs/architecture.md)
- [Roadmap](docs/roadmap.md)

## Current implementation
- src/domain/workflow.ts: minimal product workflow lifecycle model.
- src/application/runtime-routing.ts: preliminary selector; redesign required to distinguish LangGraph framework, LangSmith Agent Server and Cloudflare product services.
- Workflow and runtime-routing tests are authored but execution is not verified.

No live provider connection or production readiness is claimed.
