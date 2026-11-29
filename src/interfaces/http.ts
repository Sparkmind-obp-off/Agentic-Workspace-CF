import { Hono, type Context } from "hono";
import { secureHeaders } from "hono/secure-headers";
import type { Repository } from "../application/repository.js";
import { WorkspaceService, bootstrapWorkspace } from "../application/workspace-service.js";
import type { Principal } from "../domain/types.js";
import { AuthError, authenticate } from "../security/auth.js";
import { sha256Hex } from "../security/crypto.js";
import { checkRateLimit } from "../security/rate-limit.js";
import { EchoRuntime } from "../runtimes/echo.js";
import { LangGraphRuntime } from "../runtimes/langgraph.js";
import type { RuntimeRegistry } from "../runtimes/runtime.js";
import { toErrorPayload } from "./errors.js";
import { handleMcpRequest, MCP_SERVER_INFO } from "./mcp.js";
import { openApiDocument } from "./openapi.js";
import { renderConsole } from "./ui.js";

export interface Bindings {
  DB?: D1Database;
  LANGGRAPH_ENABLED?: string;
  LANGGRAPH_BASE_URL?: string;
  LANGSMITH_API_KEY?: string;
  /** Secret. When unset, POST /api/v1/bootstrap is disabled (fail closed). */
  BOOTSTRAP_TOKEN?: string;
  /** Comma-separated extra Origins allowed to call /mcp from browsers. */
  MCP_ALLOWED_ORIGINS?: string;
  RATE_LIMIT_PER_MINUTE?: string;
}

type Vars = { principal: Principal; service: WorkspaceService; repo: Repository };
type Env = { Bindings: Bindings; Variables: Vars };

export interface AppOptions {
  repoFactory: (env: Bindings) => Repository | null;
  runtimeFactory?: (env: Bindings) => RuntimeRegistry;
}

export const APP_VERSION = MCP_SERVER_INFO.version;

function defaultRuntimes(env: Bindings): RuntimeRegistry {
  return {
    echo: new EchoRuntime(),
    langgraph: new LangGraphRuntime({
      enabled: env.LANGGRAPH_ENABLED === "true",
      baseUrl: env.LANGGRAPH_BASE_URL,
      apiKey: env.LANGSMITH_API_KEY
    })
  };
}

function errorResponse(c: Context, error: unknown) {
  const { status, body } = toErrorPayload(error);
  if (status === 500) console.error("unhandled_error", (error as Error)?.message);
  return c.json(body, status);
}

/** Constant-time comparison via hashing both sides. */
async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0 && a.length === b.length;
}

export function createApp(options: AppOptions) {
  const app = new Hono<Env>();
  const runtimeFactory = options.runtimeFactory ?? defaultRuntimes;

  app.use("*", secureHeaders());

  app.onError((err, c) => errorResponse(c, err));
  app.notFound((c) => c.json({ error: { code: "not_found", message: "Route not found" } }, 404));

  // Repository + service per request (Workers are stateless between requests).
  const servicesMiddleware = async (c: Context<Env>, next: () => Promise<void>) => {
    const env = c.env ?? {};
    const repo = options.repoFactory(env);
    if (!repo) return c.json({ error: { code: "unavailable", message: "Database binding DB is not configured" } }, 503);
    c.set("repo", repo);
    c.set(
      "service",
      new WorkspaceService({
        repo,
        runtimes: runtimeFactory(env),
        providerEnv: {
          hasD1: true,
          langgraphEnabled: env.LANGGRAPH_ENABLED === "true",
          langgraphUrl: Boolean(env.LANGGRAPH_BASE_URL),
          langsmithKey: Boolean(env.LANGSMITH_API_KEY)
        }
      })
    );
    await next();
  };
  app.use("/api/*", servicesMiddleware);
  app.use("/mcp", servicesMiddleware);

  // ---------- public endpoints ----------
  app.get("/", (c) => c.html(renderConsole()));
  app.get("/health", (c) =>
    c.json({ status: "ok", service: MCP_SERVER_INFO.name, version: APP_VERSION, database: Boolean(c.env?.DB) })
  );
  app.get("/openapi.json", (c) => c.json(openApiDocument(new URL(c.req.url).origin)));

  app.post("/api/v1/bootstrap", async (c) => {
    const configured = c.env?.BOOTSTRAP_TOKEN;
    if (!configured || configured.length < 24) {
      return c.json({ error: { code: "bootstrap_disabled", message: "Bootstrap is disabled: BOOTSTRAP_TOKEN secret is not set" } }, 403);
    }
    const ip = c.req.header("cf-connecting-ip") ?? "unknown";
    const rl = await checkRateLimit(c.var.repo, `bootstrap:${ip}`, 5, 600);
    if (!rl.allowed) return c.json({ error: { code: "rate_limited", message: "Too many bootstrap attempts" } }, 429);
    const provided = c.req.header("x-bootstrap-token") ?? "";
    if (!(await safeEqual(provided, configured))) {
      return c.json({ error: { code: "unauthorized", message: "Invalid bootstrap token" } }, 401);
    }
    const body = (await c.req.json().catch(() => ({}))) as { name?: unknown };
    try {
      const result = await bootstrapWorkspace(c.var.repo, typeof body.name === "string" ? body.name : "Agentic Workspace");
      return c.json(
        {
          workspace: result.workspace,
          ownerKey: { id: result.keyId, token: result.token },
          warning: "Store this owner token now; it is shown only once. Remove BOOTSTRAP_TOKEN afterwards."
        },
        201
      );
    } catch (error) {
      return errorResponse(c, error);
    }
  });

  // ---------- authentication + rate limiting ----------
  const authMiddleware = async (c: Context<Env>, next: () => Promise<void>) => {
    try {
      const principal = await authenticate(c.var.repo, c.req.header("authorization"));
      const limit = Number(c.env?.RATE_LIMIT_PER_MINUTE ?? "120") || 120;
      const rl = await checkRateLimit(c.var.repo, `key:${principal.keyId}`, limit, 60);
      c.header("x-ratelimit-limit", String(rl.limit));
      c.header("x-ratelimit-remaining", String(rl.remaining));
      if (!rl.allowed) {
        c.header("retry-after", String(Math.max(1, rl.resetAt - Math.floor(Date.now() / 1000))));
        return c.json({ error: { code: "rate_limited", message: "Rate limit exceeded" } }, 429);
      }
      c.set("principal", principal);
    } catch (error) {
      if (error instanceof AuthError && error.status === 401) {
        c.header("www-authenticate", 'Bearer realm="agentic-workspace"');
      }
      return errorResponse(c, error);
    }
    await next();
  };

  // ---------- REST v1 ----------
  const v1 = new Hono<Env>();
  v1.use("*", authMiddleware);

  v1.get("/workspace", async (c) => c.json(await c.var.service.getWorkspaceOverview(c.var.principal)));
  v1.get("/agents", async (c) => c.json({ data: await c.var.service.listAgents(c.var.principal) }));
  v1.post("/agents", async (c) => c.json(await c.var.service.createAgent(c.var.principal, await c.req.json()), 201));
  v1.get("/agents/:id", async (c) => c.json(await c.var.service.getAgent(c.var.principal, c.req.param("id"))));

  v1.get("/runs", async (c) => c.json({ data: await c.var.service.listRuns(c.var.principal, c.req.query()) }));
  v1.post("/runs", async (c) => {
    const body = (await c.req.json()) as Record<string, unknown>;
    const headerKey = c.req.header("idempotency-key");
    if (headerKey && body && typeof body === "object" && body.idempotencyKey === undefined) body.idempotencyKey = headerKey;
    const { run, created } = await c.var.service.submitRun(c.var.principal, body);
    return c.json(run, created ? 201 : 200);
  });
  v1.get("/runs/:id", async (c) =>
    c.json(await c.var.service.getRun(c.var.principal, c.req.param("id"), { refresh: c.req.query("refresh") === "true" }))
  );
  v1.post("/runs/:id/cancel", async (c) => c.json(await c.var.service.cancelRun(c.var.principal, c.req.param("id"))));

  v1.get("/approvals", async (c) => {
    const status = c.req.query("status");
    const allowed = ["pending", "approved", "rejected"] as const;
    const filter = allowed.find((s) => s === status);
    return c.json({ data: await c.var.service.listApprovals(c.var.principal, filter) });
  });
  v1.post("/approvals/:id/decision", async (c) =>
    c.json(await c.var.service.decideApproval(c.var.principal, c.req.param("id"), await c.req.json()))
  );

  v1.get("/providers", (c) => c.json({ data: c.var.service.listProviders(c.var.principal) }));
  v1.get("/runtimes", async (c) => c.json({ data: await c.var.service.runtimeHealth(c.var.principal) }));
  v1.get("/audit", async (c) =>
    c.json({ data: await c.var.service.listAudit(c.var.principal, Number(c.req.query("limit") ?? "50") || 50) })
  );

  v1.get("/keys", async (c) => c.json({ data: await c.var.service.listApiKeys(c.var.principal) }));
  v1.post("/keys", async (c) => c.json(await c.var.service.createApiKey(c.var.principal, await c.req.json()), 201));
  v1.delete("/keys/:id", async (c) => c.json(await c.var.service.revokeApiKey(c.var.principal, c.req.param("id"))));

  app.route("/api/v1", v1);

  // ---------- MCP (Streamable HTTP, stateless, JSON responses) ----------
  app.all("/mcp", async (c, next) => {
    // DNS-rebinding / cross-site protection: browsers always send Origin.
    const origin = c.req.header("origin");
    if (origin) {
      const self = new URL(c.req.url).origin;
      const extra = (c.env?.MCP_ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
      if (origin !== self && !extra.includes(origin)) {
        return c.json({ error: { code: "forbidden_origin", message: "Origin not allowed" } }, 403);
      }
    }
    if (c.req.method !== "POST") {
      // Stateless server: no standalone SSE stream and no sessions to delete.
      c.header("allow", "POST");
      return c.json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null }, 405);
    }
    return authMiddleware(c, next);
  }, async (c) => handleMcpRequest(c.req.raw, c.var.service, c.var.principal));

  return app;
}
