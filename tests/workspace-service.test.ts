import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { WorkspaceService, bootstrapWorkspace } from "../src/application/workspace-service.js";
import { authenticate } from "../src/security/auth.js";
import { DomainError } from "../src/domain/types.js";
import type { RuntimeAdapter } from "../src/runtimes/runtime.js";
import { EchoRuntime } from "../src/runtimes/echo.js";
import { providerEnv, setup } from "./helpers.js";

describe("bootstrap", () => {
  it("creates workspace, admin key and echo agent exactly once", async () => {
    const { repo, boot } = await setup();
    expect(boot.token).toMatch(/^aw_[0-9a-f]{64}$/);
    expect((await repo.listAgents(boot.workspace.id))[0]?.runtime).toBe("echo");
    await expect(bootstrapWorkspace(repo, "again")).rejects.toMatchObject({ code: "conflict" });
  });
});

describe("runs", () => {
  it("dispatches to the echo runtime and succeeds", async () => {
    const { service, owner, echoAgent } = await setup();
    const { run, created } = await service.submitRun(owner, { agentId: echoAgent.id, input: { q: 1 } });
    expect(created).toBe(true);
    expect(run.status).toBe("succeeded");
    expect(run.output).toMatchObject({ echo: { q: 1 }, runtime: "echo" });
  });

  it("is idempotent per workspace and key", async () => {
    const { service, owner, echoAgent, repo } = await setup();
    const a = await service.submitRun(owner, { agentId: echoAgent.id, input: 1, idempotencyKey: "same-key-123" });
    const b = await service.submitRun(owner, { agentId: echoAgent.id, input: 2, idempotencyKey: "same-key-123" });
    expect(b.created).toBe(false);
    expect(b.run.id).toBe(a.run.id);
    expect(repo.runs.size).toBe(1);
  });

  it("rejects oversized input and invalid payloads", async () => {
    const { service, owner, echoAgent } = await setup();
    await expect(service.submitRun(owner, { agentId: echoAgent.id, input: "x".repeat(40_000) })).rejects.toMatchObject({ code: "invalid" });
    await expect(service.submitRun(owner, { input: 1 })).rejects.toBeInstanceOf(ZodError);
  });

  it("fails closed when the runtime is not configured", async () => {
    const { service, owner } = await setup();
    const agent = await service.createAgent(owner, { name: "LG", runtime: "langgraph", assistantId: "agent" });
    const { run } = await service.submitRun(owner, { agentId: agent.id, input: {} });
    expect(run.status).toBe("failed");
    expect(run.error).toMatch(/not configured/);
  });

  it("marks a run failed when the runtime throws, without leaking a stack", async () => {
    const throwing: RuntimeAdapter = {
      id: "echo",
      configured: true,
      dispatch: async () => {
        throw new Error("upstream 502");
      },
      health: async () => ({ id: "echo", configured: true, healthy: false, detail: "" })
    };
    const { service, owner, echoAgent } = await setup({ echo: throwing });
    const { run } = await service.submitRun(owner, { agentId: echoAgent.id, input: {} });
    expect(run.status).toBe("failed");
    expect(run.error).toBe("upstream 502");
  });

  it("cancels non-terminal runs and refuses terminal ones", async () => {
    const { service, owner, echoAgent } = await setup();
    const gated = await service.createAgent(owner, { name: "gated", runtime: "echo", requiresApproval: true });
    const { run } = await service.submitRun(owner, { agentId: gated.id, input: {} });
    expect((await service.cancelRun(owner, run.id)).status).toBe("cancelled");
    expect((await service.listApprovals(owner, "pending")).length).toBe(0);
    const done = await service.submitRun(owner, { agentId: echoAgent.id, input: {} });
    await expect(service.cancelRun(owner, done.run.id)).rejects.toMatchObject({ code: "conflict" });
  });
});

describe("approvals (human in the loop)", () => {
  it("holds runs for approval and dispatches after approval", async () => {
    const { service, owner, keyWith } = await setup();
    const gated = await service.createAgent(owner, { name: "gated", runtime: "echo", requiresApproval: true });
    const submitter = await keyWith(["runs:write", "runs:read"], "submitter");
    const { run } = await service.submitRun(submitter.principal, { agentId: gated.id, input: { x: 1 } });
    expect(run.status).toBe("waiting_approval");

    const [approval] = await service.listApprovals(owner, "pending");
    const result = await service.decideApproval(owner, approval!.id, { decision: "approve" });
    expect(result.approval.status).toBe("approved");
    expect(result.run.status).toBe("succeeded");
    await expect(service.decideApproval(owner, approval!.id, { decision: "approve" })).rejects.toMatchObject({ code: "conflict" });
  });

  it("enforces separation of duties for non-admin approvers", async () => {
    const { service, owner, keyWith } = await setup();
    const gated = await service.createAgent(owner, { name: "gated", runtime: "echo", requiresApproval: true });
    const both = await keyWith(["runs:write", "runs:read", "approvals:write"]);
    await service.submitRun(both.principal, { agentId: gated.id, input: {} });
    const [approval] = await service.listApprovals(owner, "pending");
    await expect(service.decideApproval(both.principal, approval!.id, { decision: "approve" })).rejects.toMatchObject({ code: "forbidden" });
  });

  it("rejection cancels the run", async () => {
    const { service, owner } = await setup();
    const gated = await service.createAgent(owner, { name: "gated", runtime: "echo", requiresApproval: true });
    const { run } = await service.submitRun(owner, { agentId: gated.id, input: {} });
    const [approval] = await service.listApprovals(owner, "pending");
    const res = await service.decideApproval(owner, approval!.id, { decision: "reject", reason: "no" });
    expect(res.run.id).toBe(run.id);
    expect(res.run.status).toBe("cancelled");
  });
});

describe("workspace isolation", () => {
  it("never returns another workspace's data", async () => {
    const a = await setup();
    // Second workspace in the SAME repository.
    a.repo.workspaces.clear();
    const bBoot = await bootstrapWorkspace(a.repo, "B");
    const bOwner = await authenticate(a.repo, `Bearer ${bBoot.token}`);
    const bService = new WorkspaceService({ repo: a.repo, runtimes: { echo: new EchoRuntime() }, providerEnv });

    const { run } = await a.service.submitRun(a.owner, { agentId: a.echoAgent.id, input: "secret" });
    await expect(bService.getRun(bOwner, run.id)).rejects.toBeInstanceOf(DomainError);
    await expect(bService.submitRun(bOwner, { agentId: a.echoAgent.id, input: 1 })).rejects.toMatchObject({ code: "not_found" });
    expect(await bService.listRuns(bOwner)).toHaveLength(0);
    expect((await bService.listAudit(bOwner)).every((e) => e.workspaceId === bBoot.workspace.id)).toBe(true);
    await expect(bService.revokeApiKey(bOwner, a.owner.keyId)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("audit and keys", () => {
  it("records write actions and never returns token hashes", async () => {
    const { service, owner, echoAgent } = await setup();
    await service.submitRun(owner, { agentId: echoAgent.id, input: {} });
    const actions = (await service.listAudit(owner)).map((e) => e.action);
    expect(actions).toEqual(expect.arrayContaining(["workspace.bootstrap", "run.submit", "run.dispatch"]));
    const keys = await service.listApiKeys(owner);
    expect(keys.every((k) => !("tokenHash" in k))).toBe(true);
  });

  it("rejects unknown scopes and self-revocation", async () => {
    const { service, owner } = await setup();
    await expect(service.createApiKey(owner, { name: "x", scopes: ["root"] })).rejects.toMatchObject({ code: "invalid" });
    await expect(service.revokeApiKey(owner, owner.keyId)).rejects.toMatchObject({ code: "conflict" });
  });

  it("requires langgraph agents to name an assistant", async () => {
    const { service, owner } = await setup();
    await expect(service.createAgent(owner, { name: "x", runtime: "langgraph" })).rejects.toMatchObject({ code: "invalid" });
  });
});
