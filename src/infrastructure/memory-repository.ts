import type { ApprovalPatch, Repository, RunPatch } from "../application/repository.js";
import type {
  Agent,
  ApiKeyRecord,
  Approval,
  ApprovalStatus,
  AuditEvent,
  Run,
  Workspace
} from "../domain/types.js";
import type { WorkflowStatus } from "../domain/workflow.js";

const clone = <T>(value: T): T => structuredClone(value);

/** In-memory repository for tests and local experiments. Not for production. */
export class MemoryRepository implements Repository {
  workspaces = new Map<string, Workspace>();
  apiKeys = new Map<string, ApiKeyRecord>();
  agents = new Map<string, Agent>();
  runs = new Map<string, Run>();
  approvals = new Map<string, Approval>();
  audit: AuditEvent[] = [];
  buckets = new Map<string, number>();

  async getWorkspace(id: string) {
    const w = this.workspaces.get(id);
    return w ? clone(w) : null;
  }

  async hasAnyWorkspace() {
    return this.workspaces.size > 0;
  }
  async createWorkspace(w: Workspace) {
    this.workspaces.set(w.id, clone(w));
  }

  async findApiKeyByHash(tokenHash: string) {
    for (const k of this.apiKeys.values()) if (k.tokenHash === tokenHash) return clone(k);
    return null;
  }
  async touchApiKey(id: string, at: string) {
    const k = this.apiKeys.get(id);
    if (k) k.lastUsedAt = at;
  }
  async createApiKey(record: ApiKeyRecord) {
    this.apiKeys.set(record.id, clone(record));
  }
  async listApiKeys(workspaceId: string) {
    return [...this.apiKeys.values()].filter((k) => k.workspaceId === workspaceId).map(clone);
  }
  async revokeApiKey(workspaceId: string, id: string, at: string) {
    const k = this.apiKeys.get(id);
    if (!k || k.workspaceId !== workspaceId || k.revokedAt) return false;
    k.revokedAt = at;
    return true;
  }

  async listAgents(workspaceId: string) {
    return [...this.agents.values()].filter((a) => a.workspaceId === workspaceId).map(clone);
  }
  async getAgent(workspaceId: string, id: string) {
    const a = this.agents.get(id);
    return a && a.workspaceId === workspaceId ? clone(a) : null;
  }
  async createAgent(agent: Agent) {
    this.agents.set(agent.id, clone(agent));
  }

  async createRun(run: Run) {
    this.runs.set(run.id, clone(run));
  }
  async getRun(workspaceId: string, id: string) {
    const r = this.runs.get(id);
    return r && r.workspaceId === workspaceId ? clone(r) : null;
  }
  async findRunByIdempotencyKey(workspaceId: string, key: string) {
    for (const r of this.runs.values()) {
      if (r.workspaceId === workspaceId && r.idempotencyKey === key) return clone(r);
    }
    return null;
  }
  async listRuns(workspaceId: string, opts: { status?: WorkflowStatus; limit: number }) {
    return [...this.runs.values()]
      .filter((r) => r.workspaceId === workspaceId && (!opts.status || r.status === opts.status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, opts.limit)
      .map(clone);
  }
  async updateRun(workspaceId: string, id: string, patch: RunPatch) {
    const r = this.runs.get(id);
    if (!r || r.workspaceId !== workspaceId) return;
    if (patch.status !== undefined) r.status = patch.status;
    if (patch.output !== undefined) r.output = clone(patch.output);
    if (patch.error !== undefined) r.error = patch.error;
    if (patch.externalRef !== undefined) r.externalRef = patch.externalRef;
    r.updatedAt = patch.updatedAt;
  }
  async countRunsByStatus(workspaceId: string) {
    const counts: Record<string, number> = {};
    for (const r of this.runs.values()) {
      if (r.workspaceId === workspaceId) counts[r.status] = (counts[r.status] ?? 0) + 1;
    }
    return counts;
  }

  async createApproval(approval: Approval) {
    this.approvals.set(approval.id, clone(approval));
  }
  async getApproval(workspaceId: string, id: string) {
    const a = this.approvals.get(id);
    return a && a.workspaceId === workspaceId ? clone(a) : null;
  }
  async listApprovals(workspaceId: string, status?: ApprovalStatus) {
    return [...this.approvals.values()]
      .filter((a) => a.workspaceId === workspaceId && (!status || a.status === status))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }
  async updateApproval(workspaceId: string, id: string, patch: ApprovalPatch) {
    const a = this.approvals.get(id);
    if (!a || a.workspaceId !== workspaceId) return;
    Object.assign(a, patch);
  }

  async appendAudit(event: AuditEvent) {
    this.audit.push(clone(event));
  }
  async listAudit(workspaceId: string, limit: number) {
    return this.audit
      .filter((e) => e.workspaceId === workspaceId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map(clone);
  }

  async incrementRateBucket(bucket: string, windowStart: number) {
    const key = `${bucket}@${windowStart}`;
    const next = (this.buckets.get(key) ?? 0) + 1;
    this.buckets.set(key, next);
    return next;
  }
}
