# ADR 0001: Full native Cloudflare runtime

- Status: Accepted
- Date: 2026-11-30

## Context
The platform must be operable from a browser, including Android, and avoid requiring a VPS, local machine, Docker, Termux or external orchestration server. Cost must be controlled with a Rp0-first and BYOK approach.

## Decision
Use Cloudflare-native services for the platform runtime. Implement orchestration as bounded, durable, event-driven steps. Use Workers for compute/API, D1 for relational state, R2 for artifacts, Queues and/or Workflows for asynchronous execution, and Durable Objects only where coordination is needed.

## Consequences
- No continuously running process; long tasks must be decomposed into bounded steps.
- Cloudflare plan limits and service pricing must be checked before provisioning.
- LangGraph may be studied as a reference or optional future adapter, never as a required server.
- Paid services and production changes require explicit owner approval.
- Manual Wrangler deployment is preferred; no GitHub Actions dependency.
