# LangGraph / LangSmith Agent Server Integration

Status: **adapter implemented, mock-tested; live connection BLOCKED** (needs owner-approved LangSmith Plus deployment).

## Responsibility split
- **LangGraph** (MIT): graph authoring — lives in the owner's LangGraph project, deployed to Agent Server. Not bundled in this Worker.
- **Agent Server**: threads, runs, checkpoints, task queue, interrupts (HITL), streaming, its own MCP endpoint.
- **This workspace**: who may submit, approvals before dispatch, audit, cross-runtime catalog, unified MCP/REST. Stores only `external_ref = "{thread_id}/{run_id}"` and last known status.

Do not deploy Agent Server inside Workers (not supported; self-hosting needs containers + Postgres + Redis → rejected by constraints).

## Adapter (`src/runtimes/langgraph.ts`)
- `dispatch`: `POST /threads` (metadata: workspace_id, workspace_run_id) → `POST /threads/{t}/runs` `{assistant_id, input, metadata}`.
- `poll` (via `GET /api/v1/runs/{id}?refresh=true` or MCP `get_run refresh=true`): `GET /threads/{t}/runs/{r}`; on success `GET /threads/{t}/state` → `values` stored as output.
- `cancel`: `POST /threads/{t}/runs/{r}/cancel`.
- `health`: `GET /ok`.
- Status map: `pending→queued`, `running→running`, `success→succeeded`, `interrupted→waiting_approval`, `cancelled→cancelled`, anything else → `failed` (fail closed).
- 10 s timeout, HTTPS enforced (reuses original `resolveRuntime` guard), API key sent as `X-Api-Key`, never logged or returned.

## Enabling (owner action, costs money)
1. Approve LangSmith Plus ($39/seat/mo + metered usage; 1 small serverless Agent Server included — verified 2026-11-29 on langchain.com/pricing).
2. Deploy a LangGraph graph to Agent Server; note the deployment URL and assistant/graph id.
3. Configure the Pages project:
   ```bash
   npx wrangler pages secret put LANGSMITH_API_KEY --project-name agentic-workspace-cf
   # set LANGGRAPH_ENABLED="true" and LANGGRAPH_BASE_URL in wrangler.jsonc vars, rebuild, redeploy
   ```
4. Create an agent: `POST /api/v1/agents {"name":"…","runtime":"langgraph","assistantId":"<graph id>"}`.
5. Verify `GET /api/v1/runtimes` shows `healthy: true`, then submit a run and poll with `refresh=true`.
6. Confirm endpoint shapes against the deployment's `/docs` before relying on them (marked UNVERIFIED).

## Known gaps
- No background poller (polling is on demand). Option: Cloudflare Queues or Agent Server webhooks.
- Interrupt resume (answering an Agent Server interrupt) not wired to workspace approvals yet.
- Streaming not proxied.
