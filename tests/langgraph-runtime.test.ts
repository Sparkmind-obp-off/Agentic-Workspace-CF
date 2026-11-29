import { describe, expect, it } from "vitest";
import { LangGraphRuntime } from "../src/runtimes/langgraph.js";
import type { Agent, Run } from "../src/domain/types.js";

const agent: Agent = {
  id: "agt_1",
  workspaceId: "ws_1",
  name: "lg",
  description: "",
  runtime: "langgraph",
  assistantId: "my-graph",
  requiresApproval: false,
  createdAt: ""
};
const run: Run = {
  id: "run_1",
  workspaceId: "ws_1",
  agentId: "agt_1",
  status: "queued",
  input: { messages: [] },
  output: null,
  error: null,
  idempotencyKey: null,
  externalRef: null,
  createdBy: "key_1",
  createdAt: "",
  updatedAt: ""
};

function mockFetch(routes: Record<string, unknown>, calls: { url: string; init: RequestInit | undefined }[]) {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    const key = `${init?.method ?? "GET"} ${new URL(url).pathname}`;
    if (!(key in routes)) return new Response("nope", { status: 404 });
    return new Response(JSON.stringify(routes[key]), { status: 200 });
  }) as typeof fetch;
}

describe("LangGraph Agent Server adapter", () => {
  it("is unconfigured unless enabled with an HTTPS URL and key", () => {
    expect(new LangGraphRuntime({ enabled: false }).configured).toBe(false);
    expect(new LangGraphRuntime({ enabled: true, baseUrl: "http://x.dev", apiKey: "k" }).configured).toBe(false);
    expect(new LangGraphRuntime({ enabled: true, baseUrl: "https://x.dev" }).configured).toBe(false);
    expect(new LangGraphRuntime({ enabled: true, baseUrl: "https://x.dev", apiKey: "k" }).configured).toBe(true);
  });

  it("creates a thread + background run and stores the reference", async () => {
    const calls: { url: string; init: RequestInit | undefined }[] = [];
    const rt = new LangGraphRuntime({
      enabled: true,
      baseUrl: "https://lg.example.com/",
      apiKey: "lsv2_test",
      fetchImpl: mockFetch(
        { "POST /threads": { thread_id: "t1" }, "POST /threads/t1/runs": { run_id: "r1", status: "pending" } },
        calls
      )
    });
    const update = await rt.dispatch(run, agent);
    expect(update).toEqual({ status: "queued", externalRef: "t1/r1" });
    expect(calls[1]?.url).toBe("https://lg.example.com/threads/t1/runs");
    expect(JSON.parse(String(calls[1]?.init?.body))).toMatchObject({ assistant_id: "my-graph", input: { messages: [] } });
    expect((calls[0]?.init?.headers as Record<string, string>)["x-api-key"]).toBe("lsv2_test");
  });

  it("polls status and reads final state values on success", async () => {
    const calls: { url: string; init: RequestInit | undefined }[] = [];
    const rt = new LangGraphRuntime({
      enabled: true,
      baseUrl: "https://lg.example.com",
      apiKey: "k",
      fetchImpl: mockFetch(
        { "GET /threads/t1/runs/r1": { status: "success" }, "GET /threads/t1/state": { values: { answer: 42 } } },
        calls
      )
    });
    expect(await rt.poll({ ...run, externalRef: "t1/r1" })).toEqual({ status: "succeeded", output: { answer: 42 } });
  });

  it("maps statuses and fails closed on unknown values", () => {
    expect(LangGraphRuntime.mapStatus("pending")).toBe("queued");
    expect(LangGraphRuntime.mapStatus("interrupted")).toBe("waiting_approval");
    expect(LangGraphRuntime.mapStatus("timeout")).toBe("failed");
    expect(LangGraphRuntime.mapStatus("weird")).toBe("failed");
  });

  it("surfaces HTTP errors without leaking the API key", async () => {
    const rt = new LangGraphRuntime({
      enabled: true,
      baseUrl: "https://lg.example.com",
      apiKey: "secret-key",
      fetchImpl: mockFetch({}, [])
    });
    await expect(rt.dispatch(run, agent)).rejects.toThrow(/HTTP 404/);
    await rt.dispatch(run, agent).catch((e: Error) => expect(e.message).not.toContain("secret-key"));
  });

  it("reports health without network when disabled", async () => {
    expect(await new LangGraphRuntime({ enabled: false }).health()).toMatchObject({ configured: false, healthy: null });
  });
});
