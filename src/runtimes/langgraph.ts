import type { Agent, Run } from "../domain/types.js";
import { resolveRuntime } from "../application/runtime-routing.js";
import type { RuntimeAdapter, RuntimeHealth, RuntimeUpdate } from "./runtime.js";

export interface LangGraphConfig {
  enabled: boolean;
  baseUrl?: string | undefined;
  /** LangSmith API key, sent as `X-Api-Key`. Stored as a Cloudflare secret only. */
  apiKey?: string | undefined;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Thin adapter over the LangGraph / LangSmith Agent Server HTTP API
 * (threads + runs). Execution, persistence, checkpointing, streaming and
 * human-in-the-loop stay inside Agent Server — this adapter only creates a
 * background run and reads back its status/output.
 *
 * Endpoints used (Agent Server API reference):
 *   POST /threads                                  -> { thread_id }
 *   POST /threads/{thread_id}/runs                 -> { run_id, status }
 *   GET  /threads/{thread_id}/runs/{run_id}        -> { status }
 *   GET  /threads/{thread_id}/state                -> { values }
 *   POST /threads/{thread_id}/runs/{run_id}/cancel
 *
 * Live connectivity is UNVERIFIED until an owner-approved deployment URL and
 * key are configured.
 */
export class LangGraphRuntime implements RuntimeAdapter {
  readonly id = "langgraph";
  readonly configured: boolean;
  private readonly baseUrl: string | null;
  private readonly configError: string | null;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly config: LangGraphConfig) {
    this.fetchImpl = config.fetchImpl ?? ((input, init) => fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 10_000;
    let baseUrl: string | null = null;
    let configError: string | null = null;
    try {
      const resolved = resolveRuntime(
        { kind: "langgraph" },
        { langgraphEnabled: config.enabled, langgraphBaseUrl: config.baseUrl ?? "" }
      );
      baseUrl = resolved.kind === "langgraph" ? resolved.baseUrl : null;
    } catch (error) {
      configError = (error as Error).message;
    }
    this.baseUrl = baseUrl;
    this.configError = configError;
    this.configured = baseUrl !== null && Boolean(config.apiKey);
  }

  private async call(path: string, init: { method: string; body?: unknown }): Promise<unknown> {
    if (!this.baseUrl || !this.config.apiKey) {
      throw new Error(this.configError ?? "LangGraph API key is not configured");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const requestInit: RequestInit = {
        method: init.method,
        headers: { "content-type": "application/json", "x-api-key": this.config.apiKey },
        signal: controller.signal
      };
      if (init.body !== undefined) requestInit.body = JSON.stringify(init.body);
      const res = await this.fetchImpl(`${this.baseUrl}${path}`, requestInit);
      if (!res.ok) {
        throw new Error(`LangGraph ${init.method} ${path} failed with HTTP ${res.status}`);
      }
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    } catch (error) {
      if ((error as Error).name === "AbortError") throw new Error(`LangGraph request timed out after ${this.timeoutMs}ms`);
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  private static parseRef(ref: string | null): { threadId: string; runId: string } | null {
    if (!ref) return null;
    const [threadId, runId] = ref.split("/");
    return threadId && runId ? { threadId, runId } : null;
  }

  static mapStatus(status: unknown): RuntimeUpdate["status"] {
    switch (status) {
      case "pending":
        return "queued";
      case "running":
        return "running";
      case "success":
        return "succeeded";
      case "interrupted":
        return "waiting_approval";
      case "cancelled":
        return "cancelled";
      default:
        return "failed"; // error, timeout and unknown values fail closed
    }
  }

  async dispatch(run: Run, agent: Agent): Promise<RuntimeUpdate> {
    if (!agent.assistantId) {
      return { status: "failed", error: "Agent has no LangGraph assistant_id configured" };
    }
    const thread = (await this.call("/threads", {
      method: "POST",
      body: { metadata: { workspace_id: run.workspaceId, workspace_run_id: run.id } }
    })) as { thread_id?: string } | null;
    if (!thread?.thread_id) throw new Error("LangGraph did not return a thread_id");

    const created = (await this.call(`/threads/${encodeURIComponent(thread.thread_id)}/runs`, {
      method: "POST",
      body: {
        assistant_id: agent.assistantId,
        input: run.input,
        metadata: { workspace_id: run.workspaceId, workspace_run_id: run.id }
      }
    })) as { run_id?: string; status?: string } | null;
    if (!created?.run_id) throw new Error("LangGraph did not return a run_id");

    return {
      status: LangGraphRuntime.mapStatus(created.status ?? "pending"),
      externalRef: `${thread.thread_id}/${created.run_id}`
    };
  }

  async poll(run: Run): Promise<RuntimeUpdate> {
    const ref = LangGraphRuntime.parseRef(run.externalRef);
    if (!ref) return { status: "failed", error: "Missing LangGraph reference" };
    const t = encodeURIComponent(ref.threadId);
    const r = encodeURIComponent(ref.runId);
    const remote = (await this.call(`/threads/${t}/runs/${r}`, { method: "GET" })) as { status?: string } | null;
    const status = LangGraphRuntime.mapStatus(remote?.status);
    if (status === "succeeded") {
      const state = (await this.call(`/threads/${t}/state`, { method: "GET" })) as { values?: unknown } | null;
      return { status, output: state?.values ?? null };
    }
    if (status === "failed") return { status, error: `LangGraph run ended with status ${String(remote?.status)}` };
    return { status };
  }

  async cancel(run: Run): Promise<void> {
    const ref = LangGraphRuntime.parseRef(run.externalRef);
    if (!ref) return;
    await this.call(
      `/threads/${encodeURIComponent(ref.threadId)}/runs/${encodeURIComponent(ref.runId)}/cancel`,
      { method: "POST" }
    );
  }

  async health(): Promise<RuntimeHealth> {
    if (!this.config.enabled) return { id: this.id, configured: false, healthy: null, detail: "Disabled (LANGGRAPH_ENABLED != true)" };
    if (!this.configured) {
      return { id: this.id, configured: false, healthy: null, detail: this.configError ?? "LANGSMITH_API_KEY secret not set" };
    }
    try {
      await this.call("/ok", { method: "GET" });
      return { id: this.id, configured: true, healthy: true, detail: "Agent Server reachable" };
    } catch (error) {
      return { id: this.id, configured: true, healthy: false, detail: (error as Error).message };
    }
  }
}
