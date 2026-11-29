# ADR 0001: Capability-first platform composition

- Status: Superseded
- Date: 2026-11-30

## Previous decision
This ADR originally selected a full native Cloudflare agent runtime as the default and treated LangGraph as optional.

## Why it is superseded
That decision contradicted the clarified product goal: reuse existing agent platforms and providers, particularly LangGraph and LangSmith, rather than rebuild capabilities that already exist. Cloudflare remains important as product/control plane and supporting infrastructure, not as an assumed replacement agent runtime.

## Current direction
See ADR 0003: Capability-first LangGraph and LangSmith integration.

Cloudflare-native services may still support product API, UI, webhooks, metadata, artifacts, integrations and distinct asynchronous tasks. They must not duplicate mature Agent Server capabilities without a documented need.
