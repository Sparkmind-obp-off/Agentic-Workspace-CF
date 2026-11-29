import { describe, expect, it } from "vitest";
import { MemoryRepository } from "../src/infrastructure/memory-repository.js";
import { createApp } from "../src/interfaces/http.js";
import { makeApp, mcpRequest, setup, testEnv } from "./helpers.js";

const json = (token: string, body?: unknown, method = body ? "POST" : "GET") => ({
  method,
  headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
  ...(body ? { body: JSON.stringify(body) } : {})
});

async function rpc(app: ReturnType<typeof makeApp>, token: string | null, method: string, params: unknown = {}, id = 1) {
  const res = await app.fetch(mcpRequest(token, { jsonrpc: "2.0", id, method, params }), testEnv);
  return { res, body: res.status === 200 ? ((await res.json()) as any) : await res.text() };
}

describe("public endpoints", () => {
  it("serves health, console and OpenAPI", async () => {
    const app = makeApp(new MemoryRepository());
    expect((await app.request("/health", {}, testEnv)).status).toBe(200);
    const html = await (await app.request("/", {}, testEnv)).text();
    expect(html).toContain("Agentic Workspace");
    expect(html).not.toContain("localStorage.setItem");
    const doc = (await (await app.request("/openapi.json", {}, testEnv)).json()) as any;
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths)).toEqual(expect.arrayContaining(["/api/v1/runs", "/mcp", "/api/v1/approvals/{id}/decision"]));
  });

  it("sets security headers", async () => {
    const res = await makeApp(new MemoryRepository()).request("/health", {}, testEnv);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("returns 503 when D1 is not bound", async () => {
    const app = createApp({ repoFactory: () => null });
    expect((await app.request("/api/v1/workspace", {}, {})).status).toBe(503);
  });
});

describe("bootstrap endpoint", () => {
  it("is disabled without BOOTSTRAP_TOKEN, rejects bad token, works once", async () => {
    const repo = new MemoryRepository();
    const app = makeApp(repo);
    expect((await app.request("/api/v1/bootstrap", { method: "POST" }, {})).status).toBe(403);
    expect((await app.request("/api/v1/bootstrap", { method: "POST", headers: { "x-bootstrap-token": "wrong" } }, testEnv)).status).toBe(401);
    const ok = await app.request(
      "/api/v1/bootstrap",
      { method: "POST", headers: { "x-bootstrap-token": testEnv.BOOTSTRAP_TOKEN!, "content-type": "application/json" }, body: JSON.stringify({ name: "Mine" }) },
      testEnv
    );
    expect(ok.status).toBe(201);
    const body = (await ok.json()) as any;
    expect(body.ownerKey.token).toMatch(/^aw_/);
    const again = await app.request("/api/v1/bootstrap", { method: "POST", headers: { "x-bootstrap-token": testEnv.BOOTSTRAP_TOKEN! } }, testEnv);
    expect(again.status).toBe(409);
  });
});

describe("REST v1", () => {
  it("requires authentication (401 + WWW-Authenticate)", async () => {
    const { repo } = await setup();
    const res = await makeApp(repo).request("/api/v1/workspace", {}, testEnv);
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("Bearer");
  });

  it("enforces scopes (403)", async () => {
    const { repo, keyWith } = await setup();
    const { token } = await keyWith(["runs:read"]);
    expect((await makeApp(repo).request("/api/v1/audit", json(token), testEnv)).status).toBe(403);
  });

  it("submits and fetches a run, honouring Idempotency-Key header", async () => {
    const { repo, boot, echoAgent } = await setup();
    const app = makeApp(repo);
    const init = json(boot.token, { agentId: echoAgent.id, input: { hi: 1 } });
    (init.headers as Record<string, string>)["idempotency-key"] = "idem-key-0001";
    const first = await app.request("/api/v1/runs", init, testEnv);
    expect(first.status).toBe(201);
    const run = (await first.json()) as any;
    expect(run.status).toBe("succeeded");
    const second = await app.request("/api/v1/runs", init, testEnv);
    expect(second.status).toBe(200);
    expect(((await second.json()) as any).id).toBe(run.id);
    const got = (await (await app.request(`/api/v1/runs/${run.id}`, json(boot.token), testEnv)).json()) as any;
    expect(got.output.echo).toEqual({ hi: 1 });
    expect(first.headers.get("x-ratelimit-limit")).toBe("120");
  });

  it("returns structured validation errors", async () => {
    const { repo, boot } = await setup();
    const res = await makeApp(repo).request("/api/v1/agents", json(boot.token, { runtime: "nope" }), testEnv);
    expect(res.status).toBe(400);
    expect(((await res.json()) as any).error.code).toBe("invalid_request");
  });

  it("rate limits per key", async () => {
    const { repo, boot } = await setup();
    const app = makeApp(repo);
    const env = { ...testEnv, RATE_LIMIT_PER_MINUTE: "2" };
    await app.request("/api/v1/agents", json(boot.token), env);
    await app.request("/api/v1/agents", json(boot.token), env);
    const res = await app.request("/api/v1/agents", json(boot.token), env);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeTruthy();
  });

  it("lists providers without claiming unconfigured integrations are connected", async () => {
    const { repo, boot } = await setup();
    const data = ((await (await makeApp(repo).request("/api/v1/providers", json(boot.token), testEnv)).json()) as any).data;
    const lg = data.find((p: any) => p.id === "langgraph-agent-server");
    expect(lg.configured).toBe(false);
    expect(lg.requiresOwnerApproval).toBe(true);
  });
});

describe("MCP Streamable HTTP", () => {
  it("rejects unauthenticated requests", async () => {
    const { repo } = await setup();
    const { res } = await rpc(makeApp(repo), null, "tools/list");
    expect(res.status).toBe(401);
  });

  it("rejects foreign Origins (DNS rebinding protection)", async () => {
    const { repo, boot } = await setup();
    const res = await makeApp(repo).fetch(
      mcpRequest(boot.token, { jsonrpc: "2.0", id: 1, method: "tools/list" }, { origin: "https://evil.example" }),
      testEnv
    );
    expect(res.status).toBe(403);
  });

  it("rejects GET (stateless server, no SSE stream)", async () => {
    const { repo, boot } = await setup();
    const res = await makeApp(repo).request("/mcp", { headers: { authorization: `Bearer ${boot.token}` } }, testEnv);
    expect(res.status).toBe(405);
  });

  it("completes the initialize handshake", async () => {
    const { repo, boot } = await setup();
    const { res, body } = await rpc(makeApp(repo), boot.token, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "vitest", version: "1" }
    });
    expect(res.status).toBe(200);
    expect(body.result.serverInfo.name).toBe("agentic-workspace-cf");
    expect(body.result.capabilities.tools).toBeDefined();
  });

  it("filters tools by scope (read-only key sees no write tools)", async () => {
    const { repo, boot, keyWith } = await setup();
    const app = makeApp(repo);
    const admin = await rpc(app, boot.token, "tools/list");
    const adminTools = admin.body.result.tools.map((t: any) => t.name);
    expect(adminTools).toEqual(expect.arrayContaining(["submit_run", "decide_approval", "workspace_overview"]));

    const { token } = await keyWith(["workspace:read", "runs:read"]);
    const ro = await rpc(app, token, "tools/list");
    const roTools = ro.body.result.tools.map((t: any) => t.name);
    expect(roTools).toContain("list_runs");
    expect(roTools).not.toContain("submit_run");
    expect(roTools).not.toContain("decide_approval");
    for (const t of ro.body.result.tools) expect(t.annotations.readOnlyHint).toBe(true);
  });

  it("calls tools through the shared service (submit_run -> get_run)", async () => {
    const { repo, boot, echoAgent } = await setup();
    const app = makeApp(repo);
    const submit = await rpc(app, boot.token, "tools/call", { name: "submit_run", arguments: { agentId: echoAgent.id, input: { via: "mcp" } } });
    const created = JSON.parse(submit.body.result.content[0].text);
    expect(created.run.status).toBe("succeeded");
    const get = await rpc(app, boot.token, "tools/call", { name: "get_run", arguments: { runId: created.run.id } });
    expect(JSON.parse(get.body.result.content[0].text).output.echo).toEqual({ via: "mcp" });
    expect(repo.audit.some((e) => e.action === "run.submit")).toBe(true);
  });

  it("returns tool errors as isError results, not transport failures", async () => {
    const { repo, boot } = await setup();
    const { body } = await rpc(makeApp(repo), boot.token, "tools/call", { name: "get_run", arguments: { runId: "run_missing" } });
    expect(body.result.isError).toBe(true);
    expect(JSON.parse(body.result.content[0].text).error.code).toBe("not_found");
  });

  it("does not let a read-only key invoke a hidden write tool", async () => {
    const { repo, keyWith, echoAgent } = await setup();
    const { token } = await keyWith(["runs:read"]);
    const { body } = await rpc(makeApp(repo), token, "tools/call", { name: "submit_run", arguments: { agentId: echoAgent.id, input: 1 } });
    // Unregistered tool -> protocol error or isError; never a created run.
    expect(repo.runs.size).toBe(0);
    expect(body.error ?? body.result?.isError).toBeTruthy();
  });
});
