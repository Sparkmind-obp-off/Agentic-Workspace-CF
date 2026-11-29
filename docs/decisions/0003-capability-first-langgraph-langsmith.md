# ADR 0003: Capability-first LangGraph and LangSmith integration

- Status: Accepted
- Date: 2026-11-30

## Context
The product should reuse existing agent platforms/providers rather than rebuild them. The previous ADR made Cloudflare Native the primary runtime and LangGraph optional, contradicting the clarified product intent.

## Decision
1. Agentic Workspace CF is the product/control plane and unified workspace.
2. LangGraph is the preferred framework for graph-based agent behavior where compatible.
3. LangSmith Agent Server is the preferred managed execution/deployment option when plan, access, compatibility and cost are verified and approved.
4. LangSmith tracing, observability and evaluation are reused where available.
5. Cloudflare provides product API/UI hosting, webhooks, identity integration, metadata, artifacts and supporting infrastructure.
6. MCP and REST/OpenAPI provide external access; existing MCP endpoints are reused before building a custom gateway.
7. Provider/runtime adapters preserve portability.
8. Custom implementation is reserved for product-specific gaps.

## Constraints
Do not assume LangSmith Plus includes unlimited usage or every deployment mode. Do not assume self-hosted Agent Server fits no-VPS/no-Docker. No paid service, billing upgrade, provisioning or production change without explicit approval.

## Consequences
The product avoids duplicating mature systems and focuses custom work on UX, integrations, governance, policy, approvals, capability discovery and unified access. Plan, compatibility and cost checks become release gates.
