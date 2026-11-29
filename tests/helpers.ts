import { MemoryRepository } from "../src/infrastructure/memory-repository.js";
import { WorkspaceService, bootstrapWorkspace } from "../src/application/workspace-service.js";
import { createApp, type Bindings } from "../src/interfaces/http.js";
import { authenticate } from "../src/security/auth.js";
import { EchoRuntime } from "../src/runtimes/echo.js";
import type { RuntimeRegistry } from "../src/runtimes/runtime.js";
import type { Scope } from "../src/domain/types.js";

export const providerEnv = { hasD1: true, langgraphEnabled: false, langgraphUrl: false, langsmithKey: false };

export async function setup(runtimes: RuntimeRegistry = { echo: new EchoRuntime() }) {
  const repo = new MemoryRepository();
  const boot = await bootstrapWorkspace(repo, "Test WS");
  const service = new WorkspaceService({ repo, runtimes, providerEnv });
  const owner = await authenticate(repo, `Bearer ${boot.token}`);
  const echoAgent = (await repo.listAgents(boot.workspace.id))[0]!;

  async function keyWith(scopes: Scope[], name = "scoped") {
    const { token } = await service.createApiKey(owner, { name, scopes });
    return { token, principal: await authenticate(repo, `Bearer ${token}`) };
  }

  return { repo, boot, service, owner, echoAgent, keyWith };
}

export function makeApp(repo: MemoryRepository, runtimes?: RuntimeRegistry) {
  return createApp({
    repoFactory: () => repo,
    ...(runtimes ? { runtimeFactory: () => runtimes } : {})
  });
}

export const testEnv: Bindings = { BOOTSTRAP_TOKEN: "bootstrap-secret-0123456789abcdef" };

export function mcpRequest(token: string | null, body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers
    },
    body: JSON.stringify(body)
  });
}
