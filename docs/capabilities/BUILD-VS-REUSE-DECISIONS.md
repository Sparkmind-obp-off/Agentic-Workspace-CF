# Build-vs-Reuse Decisions

Every BUILD below records why reuse/integration/configuration was insufficient.

| Item | Decision | Evidence / justification |
|---|---|---|
| MCP protocol handling | REUSE `@modelcontextprotocol/sdk` | Mature, MIT, Web-standard transport works in Workers (verified by local workerd smoke test). |
| MCP gateway (thin) | BUILD | Agent Server's MCP endpoint exposes *agents*, not workspace governance; no existing product provides workspace-scoped approvals + audit + scope filtering across runtimes. Gateway contains no business logic — it maps tools to `WorkspaceService`. |
| REST routing | REUSE Hono | Standard for Cloudflare Pages. |
| OpenAPI document | BUILD (hand-written, contract-tested) | `@hono/zod-openapi` would add a dependency and rewrite all routes; a static 3.1 doc + test that asserts key paths is cheaper at this size. Revisit when routes > ~30. |
| Workflow state machine | ENHANCE existing | Kept original; added `queued ⇄ waiting_approval` for pre-dispatch approval and `isTerminal`. |
| Runtime routing | REUSE existing | Original `resolveRuntime` reused as LangGraph config guard. |
| Agent execution | INTEGRATE Agent Server | Duplicating threads/checkpoints/queues is a non-goal (ADR 0003). |
| Echo runtime | BUILD | Needed to verify the control plane end-to-end at Rp0 without any paid API. ~20 lines. |
| API-key auth | BUILD on Web Crypto | OAuth providers need an identity source and storage design (deferred). Hashed bearer keys are the minimal secure, fail-closed option and are compatible with MCP clients that accept static headers. |
| Rate limiting | BUILD on D1 | Cloudflare Rate Limiting binding / WAF rules: availability and pricing for this account UNVERIFIED; D1 counter is free and cross-isolate. |
| Approvals, separation of duties, audit | BUILD | Core product differentiation (ADR 0002/0003). |
| Provider registry | BUILD (data + live config flags) | No external registry covers plan/cost/license facts for this stack. |
| Console UI | BUILD (minimal) | Single HTML page using CDN Tailwind; no framework added. |
| Agents SDK `createMcpHandler` | DEFER | Adds the `agents` dependency for a stateless use case the SDK transport already covers. |
| OAuth provider library | DEFER | Requires storage + identity decisions; documented as next phase. |
| Self-hosted Agent Server | REJECT | Requires containers, Postgres, Redis → violates no-VPS/no-Docker. |
