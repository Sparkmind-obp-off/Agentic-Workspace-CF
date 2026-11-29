import { z } from "zod";
import type { Repository } from "./repository.js";
import {
  DomainError,
  agentRuntimes,
  isScope,
  scopes as allScopes,
  type Agent,
  type ApiKeyRecord,
  type Approval,
  type Principal,
  type Run,
  type Scope
} from "../domain/types.js";
import { isTerminal, transitionWorkflow, workflowStatuses, type WorkflowStatus } from "../domain/workflow.js";
import { requireScope } from "../security/auth.js";
import { newId, randomToken, sha256Hex } from "../security/crypto.js";
import type { RuntimeRegistry, RuntimeUpdate } from "../runtimes/runtime.js";
import { providerStatuses, type ProviderEnvironment } from "./provider-registry.js";

/** Input schemas shared by REST and MCP so validation is identical on both paths. */
export const MAX_INPUT_BYTES = 32 * 1024;

export const createAgentSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).default(""),
  runtime: z.enum(agentRuntimes),
  assistantId: z.string().trim().min(1).max(200).optional(),
  requiresApproval: z.boolean().default(false)
});

export const submitRunSchema = z.object({
  agentId: z.string().min(1).max(100),
  input: z.unknown(),
  idempotencyKey: z.string().trim().min(8).max(128).optional()
});

export const decideApprovalSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  reason: z.string().trim().max(500).optional()
});

export const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(80),
  scopes: z.array(z.string()).min(1).max(allScopes.length)
});

export const listRunsSchema = z.object({
  status: z.enum(workflowStatuses).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export interface ServiceDeps {
  repo: Repository;
  runtimes: RuntimeRegistry;
  providerEnv: ProviderEnvironment;
  now?: () => string;
}

export class WorkspaceService {
  private readonly repo: Repository;
  private readonly runtimes: RuntimeRegistry;
  private readonly providerEnv: ProviderEnvironment;
  private readonly now: () => string;

  constructor(deps: ServiceDeps) {
    this.repo = deps.repo;
    this.runtimes = deps.runtimes;
    this.providerEnv = deps.providerEnv;
    this.now = deps.now ?? (() => new Date().toISOString());
  }

  private async audit(p: Principal, action: string, target: string | null, detail: unknown = null) {
    await this.repo.appendAudit({
      id: newId("aud"),
      workspaceId: p.workspaceId,
      actor: p.keyId,
      action,
      target,
      detail,
      createdAt: this.now()
    });
  }

  // ---------- workspace ----------
  async getWorkspaceOverview(p: Principal) {
    requireScope(p, "workspace:read");
    const workspace = await this.repo.getWorkspace(p.workspaceId);
    if (!workspace) throw new DomainError("not_found", "Workspace not found");
    const [agents, runCounts, pending] = await Promise.all([
      this.repo.listAgents(p.workspaceId),
      this.repo.countRunsByStatus(p.workspaceId),
      this.repo.listApprovals(p.workspaceId, "pending")
    ]);
    return {
      workspace,
      principal: { keyId: p.keyId, name: p.name, scopes: p.scopes },
      agentCount: agents.length,
      runCounts,
      pendingApprovals: pending.length
    };
  }

  // ---------- agents ----------
  async listAgents(p: Principal): Promise<Agent[]> {
    requireScope(p, "workspace:read");
    return this.repo.listAgents(p.workspaceId);
  }

  async getAgent(p: Principal, id: string): Promise<Agent> {
    requireScope(p, "workspace:read");
    const agent = await this.repo.getAgent(p.workspaceId, id);
    if (!agent) throw new DomainError("not_found", "Agent not found");
    return agent;
  }

  async createAgent(p: Principal, raw: unknown): Promise<Agent> {
    requireScope(p, "agents:write");
    const input = createAgentSchema.parse(raw);
    if (input.runtime === "langgraph" && !input.assistantId) {
      throw new DomainError("invalid", "assistantId is required for langgraph agents");
    }
    const agent: Agent = {
      id: newId("agt"),
      workspaceId: p.workspaceId,
      name: input.name,
      description: input.description,
      runtime: input.runtime,
      assistantId: input.assistantId ?? null,
      requiresApproval: input.requiresApproval,
      createdAt: this.now()
    };
    await this.repo.createAgent(agent);
    await this.audit(p, "agent.create", agent.id, { runtime: agent.runtime });
    return agent;
  }

  // ---------- runs ----------
  async submitRun(p: Principal, raw: unknown): Promise<{ run: Run; created: boolean }> {
    requireScope(p, "runs:write");
    const input = submitRunSchema.parse(raw);
    const serialized = JSON.stringify(input.input ?? null);
    if (new TextEncoder().encode(serialized).byteLength > MAX_INPUT_BYTES) {
      throw new DomainError("invalid", `Run input exceeds ${MAX_INPUT_BYTES} bytes`);
    }

    if (input.idempotencyKey) {
      const existing = await this.repo.findRunByIdempotencyKey(p.workspaceId, input.idempotencyKey);
      if (existing) {
        if (existing.agentId !== input.agentId) {
          throw new DomainError("conflict", "Idempotency key already used for a different agent");
        }
        return { run: existing, created: false };
      }
    }

    const agent = await this.repo.getAgent(p.workspaceId, input.agentId);
    if (!agent) throw new DomainError("not_found", "Agent not found");

    const ts = this.now();
    const run: Run = {
      id: newId("run"),
      workspaceId: p.workspaceId,
      agentId: agent.id,
      status: "queued",
      input: input.input ?? null,
      output: null,
      error: null,
      idempotencyKey: input.idempotencyKey ?? null,
      externalRef: null,
      createdBy: p.keyId,
      createdAt: ts,
      updatedAt: ts
    };
    await this.repo.createRun(run);
    await this.audit(p, "run.submit", run.id, { agentId: agent.id });

    if (agent.requiresApproval) {
      const status = transitionWorkflow("queued", "waiting_approval");
      await this.repo.updateRun(p.workspaceId, run.id, { status, updatedAt: this.now() });
      await this.repo.createApproval({
        id: newId("apr"),
        workspaceId: p.workspaceId,
        runId: run.id,
        status: "pending",
        reason: null,
        decidedBy: null,
        createdAt: this.now(),
        decidedAt: null
      });
      return { run: await this.mustGetRun(p.workspaceId, run.id), created: true };
    }

    await this.dispatch(p, run, agent);
    return { run: await this.mustGetRun(p.workspaceId, run.id), created: true };
  }

  private async mustGetRun(workspaceId: string, id: string): Promise<Run> {
    const run = await this.repo.getRun(workspaceId, id);
    if (!run) throw new DomainError("not_found", "Run not found");
    return run;
  }

  /** Applies a runtime update while enforcing the workflow state machine. */
  private async applyUpdate(workspaceId: string, run: Run, update: RuntimeUpdate) {
    let status: WorkflowStatus = run.status;
    if (update.status !== status) {
      // Allow multi-hop transitions reported by a runtime (e.g. queued -> succeeded via running).
      if (status === "queued" && (update.status === "succeeded" || update.status === "waiting_approval")) {
        status = transitionWorkflow(status, "running");
      }
      status = transitionWorkflow(status, update.status);
    }
    await this.repo.updateRun(workspaceId, run.id, {
      status,
      ...(update.output !== undefined ? { output: update.output } : {}),
      ...(update.error !== undefined ? { error: update.error } : {}),
      ...(update.externalRef !== undefined ? { externalRef: update.externalRef } : {}),
      updatedAt: this.now()
    });
  }

  private async dispatch(p: Principal, run: Run, agent: Agent) {
    const adapter = this.runtimes[agent.runtime];
    if (!adapter || !adapter.configured) {
      await this.applyUpdate(p.workspaceId, run, {
        status: "failed",
        error: `Runtime '${agent.runtime}' is not configured`
      });
      await this.audit(p, "run.dispatch_failed", run.id, { reason: "runtime_unconfigured" });
      return;
    }
    try {
      const update = await adapter.dispatch(run, agent);
      await this.applyUpdate(p.workspaceId, run, update);
      await this.audit(p, "run.dispatch", run.id, { runtime: adapter.id, status: update.status });
    } catch (error) {
      await this.applyUpdate(p.workspaceId, run, { status: "failed", error: (error as Error).message });
      await this.audit(p, "run.dispatch_failed", run.id, { runtime: adapter.id });
    }
  }

  async getRun(p: Principal, id: string, opts: { refresh?: boolean } = {}): Promise<Run> {
    requireScope(p, "runs:read");
    const run = await this.mustGetRun(p.workspaceId, id);
    if (opts.refresh && !isTerminal(run.status) && run.externalRef) {
      const agent = await this.repo.getAgent(p.workspaceId, run.agentId);
      const adapter = agent ? this.runtimes[agent.runtime] : undefined;
      if (agent && adapter?.poll && adapter.configured) {
        try {
          await this.applyUpdate(p.workspaceId, run, await adapter.poll(run, agent));
        } catch {
          // Polling failures are non-fatal; the stored status is returned unchanged.
        }
        return this.mustGetRun(p.workspaceId, id);
      }
    }
    return run;
  }

  async listRuns(p: Principal, raw: unknown = {}): Promise<Run[]> {
    requireScope(p, "runs:read");
    const q = listRunsSchema.parse(raw ?? {});
    return this.repo.listRuns(p.workspaceId, { limit: q.limit, ...(q.status ? { status: q.status } : {}) });
  }

  async cancelRun(p: Principal, id: string): Promise<Run> {
    requireScope(p, "runs:write");
    const run = await this.mustGetRun(p.workspaceId, id);
    if (isTerminal(run.status)) throw new DomainError("conflict", `Run is already ${run.status}`);
    const agent = await this.repo.getAgent(p.workspaceId, run.agentId);
    const adapter = agent ? this.runtimes[agent.runtime] : undefined;
    if (agent && adapter?.cancel && run.externalRef) {
      try {
        await adapter.cancel(run, agent);
      } catch {
        // Record local cancellation even when the remote cancel fails; surfaced in audit.
      }
    }
    await this.repo.updateRun(p.workspaceId, id, { status: transitionWorkflow(run.status, "cancelled"), updatedAt: this.now() });
    for (const a of await this.repo.listApprovals(p.workspaceId, "pending")) {
      if (a.runId === id) {
        await this.repo.updateApproval(p.workspaceId, a.id, {
          status: "rejected",
          reason: "Run cancelled",
          decidedBy: p.keyId,
          decidedAt: this.now()
        });
      }
    }
    await this.audit(p, "run.cancel", id);
    return this.mustGetRun(p.workspaceId, id);
  }

  // ---------- approvals ----------
  async listApprovals(p: Principal, status?: Approval["status"]): Promise<Approval[]> {
    requireScope(p, "runs:read");
    return this.repo.listApprovals(p.workspaceId, status);
  }

  async decideApproval(p: Principal, id: string, raw: unknown): Promise<{ approval: Approval; run: Run }> {
    requireScope(p, "approvals:write");
    const input = decideApprovalSchema.parse(raw);
    const approval = await this.repo.getApproval(p.workspaceId, id);
    if (!approval) throw new DomainError("not_found", "Approval not found");
    if (approval.status !== "pending") throw new DomainError("conflict", `Approval already ${approval.status}`);
    const run = await this.mustGetRun(p.workspaceId, approval.runId);
    if (run.createdBy === p.keyId && !p.scopes.includes("admin")) {
      throw new DomainError("forbidden", "Separation of duties: the submitting key cannot approve its own run");
    }

    const status = input.decision === "approve" ? "approved" : "rejected";
    await this.repo.updateApproval(p.workspaceId, id, {
      status,
      reason: input.reason ?? null,
      decidedBy: p.keyId,
      decidedAt: this.now()
    });
    await this.audit(p, `approval.${status}`, id, { runId: run.id });

    if (status === "rejected") {
      await this.repo.updateRun(p.workspaceId, run.id, {
        status: transitionWorkflow(run.status, "cancelled"),
        error: "Rejected by approver",
        updatedAt: this.now()
      });
    } else {
      await this.repo.updateRun(p.workspaceId, run.id, { status: transitionWorkflow(run.status, "queued"), updatedAt: this.now() });
      const agent = await this.repo.getAgent(p.workspaceId, run.agentId);
      if (agent) await this.dispatch(p, await this.mustGetRun(p.workspaceId, run.id), agent);
    }
    const updated = await this.repo.getApproval(p.workspaceId, id);
    return { approval: updated!, run: await this.mustGetRun(p.workspaceId, run.id) };
  }

  // ---------- providers / runtimes ----------
  listProviders(p: Principal) {
    requireScope(p, "providers:read");
    return providerStatuses(this.providerEnv);
  }

  async runtimeHealth(p: Principal) {
    requireScope(p, "providers:read");
    const adapters = Object.values(this.runtimes).filter((a) => a !== undefined);
    return Promise.all(adapters.map((a) => a.health()));
  }

  // ---------- audit ----------
  async listAudit(p: Principal, limit = 50) {
    requireScope(p, "audit:read");
    return this.repo.listAudit(p.workspaceId, Math.min(Math.max(limit, 1), 200));
  }

  // ---------- API keys (admin) ----------
  async createApiKey(p: Principal, raw: unknown): Promise<{ key: Omit<ApiKeyRecord, "tokenHash">; token: string }> {
    requireScope(p, "admin");
    const input = createApiKeySchema.parse(raw);
    const requested = [...new Set(input.scopes)];
    const invalid = requested.filter((s) => !isScope(s));
    if (invalid.length) throw new DomainError("invalid", `Unknown scopes: ${invalid.join(", ")}`);
    const token = randomToken("aw");
    const record: ApiKeyRecord = {
      id: newId("key"),
      workspaceId: p.workspaceId,
      name: input.name,
      tokenHash: await sha256Hex(token),
      scopes: requested as Scope[],
      createdAt: this.now(),
      revokedAt: null,
      lastUsedAt: null
    };
    await this.repo.createApiKey(record);
    await this.audit(p, "apikey.create", record.id, { scopes: record.scopes });
    const { tokenHash: _omit, ...publicRecord } = record;
    return { key: publicRecord, token };
  }

  async listApiKeys(p: Principal) {
    requireScope(p, "admin");
    return (await this.repo.listApiKeys(p.workspaceId)).map(({ tokenHash: _omit, ...rest }) => rest);
  }

  async revokeApiKey(p: Principal, id: string) {
    requireScope(p, "admin");
    if (id === p.keyId) throw new DomainError("conflict", "Refusing to revoke the key used for this request");
    const ok = await this.repo.revokeApiKey(p.workspaceId, id, this.now());
    if (!ok) throw new DomainError("not_found", "Active API key not found");
    await this.audit(p, "apikey.revoke", id);
    return { revoked: true };
  }
}

/**
 * One-time bootstrap: creates the first workspace, a diagnostic echo agent
 * and an owner (admin) API key. Refuses if any workspace already exists.
 */
export async function bootstrapWorkspace(
  repo: Repository,
  name: string,
  now: () => string = () => new Date().toISOString()
) {
  if (await repo.hasAnyWorkspace()) throw new DomainError("conflict", "Workspace already bootstrapped");
  const ts = now();
  const workspace = { id: newId("ws"), name: name.slice(0, 80) || "Agentic Workspace", createdAt: ts };
  await repo.createWorkspace(workspace);
  const token = randomToken("aw");
  const key: ApiKeyRecord = {
    id: newId("key"),
    workspaceId: workspace.id,
    name: "owner",
    tokenHash: await sha256Hex(token),
    scopes: ["admin"],
    createdAt: ts,
    revokedAt: null,
    lastUsedAt: null
  };
  await repo.createApiKey(key);
  await repo.createAgent({
    id: newId("agt"),
    workspaceId: workspace.id,
    name: "Echo (diagnostic)",
    description: "Built-in zero-cost runtime that echoes input. Use it to verify REST/MCP/approvals end-to-end.",
    runtime: "echo",
    assistantId: null,
    requiresApproval: false,
    createdAt: ts
  });
  await repo.appendAudit({
    id: newId("aud"),
    workspaceId: workspace.id,
    actor: "bootstrap",
    action: "workspace.bootstrap",
    target: workspace.id,
    detail: null,
    createdAt: ts
  });
  return { workspace, keyId: key.id, token };
}
