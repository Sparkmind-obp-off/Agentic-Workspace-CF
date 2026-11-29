import type { ApprovalPatch, Repository, RunPatch } from "../application/repository.js";
import type {
  Agent,
  AgentRuntime,
  ApiKeyRecord,
  Approval,
  ApprovalStatus,
  AuditEvent,
  Run,
  Scope,
  Workspace
} from "../domain/types.js";
import type { WorkflowStatus } from "../domain/workflow.js";

type Row = Record<string, unknown>;

const str = (v: unknown): string => String(v);
const strOrNull = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
const parseJson = (v: unknown): unknown => {
  if (v === null || v === undefined) return null;
  try {
    return JSON.parse(String(v));
  } catch {
    return null;
  }
};

function toApiKey(r: Row): ApiKeyRecord {
  return {
    id: str(r.id),
    workspaceId: str(r.workspace_id),
    name: str(r.name),
    tokenHash: str(r.token_hash),
    scopes: (parseJson(r.scopes) as Scope[] | null) ?? [],
    createdAt: str(r.created_at),
    revokedAt: strOrNull(r.revoked_at),
    lastUsedAt: strOrNull(r.last_used_at)
  };
}

function toAgent(r: Row): Agent {
  return {
    id: str(r.id),
    workspaceId: str(r.workspace_id),
    name: str(r.name),
    description: str(r.description ?? ""),
    runtime: str(r.runtime) as AgentRuntime,
    assistantId: strOrNull(r.assistant_id),
    requiresApproval: Number(r.requires_approval) === 1,
    createdAt: str(r.created_at)
  };
}

function toRun(r: Row): Run {
  return {
    id: str(r.id),
    workspaceId: str(r.workspace_id),
    agentId: str(r.agent_id),
    status: str(r.status) as WorkflowStatus,
    input: parseJson(r.input),
    output: parseJson(r.output),
    error: strOrNull(r.error),
    idempotencyKey: strOrNull(r.idempotency_key),
    externalRef: strOrNull(r.external_ref),
    createdBy: str(r.created_by),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at)
  };
}

function toApproval(r: Row): Approval {
  return {
    id: str(r.id),
    workspaceId: str(r.workspace_id),
    runId: str(r.run_id),
    status: str(r.status) as ApprovalStatus,
    reason: strOrNull(r.reason),
    decidedBy: strOrNull(r.decided_by),
    createdAt: str(r.created_at),
    decidedAt: strOrNull(r.decided_at)
  };
}

function toAudit(r: Row): AuditEvent {
  return {
    id: str(r.id),
    workspaceId: str(r.workspace_id),
    actor: str(r.actor),
    action: str(r.action),
    target: strOrNull(r.target),
    detail: parseJson(r.detail),
    createdAt: str(r.created_at)
  };
}

/** Cloudflare D1 implementation. Every tenant query is scoped by workspace_id. */
export class D1Repository implements Repository {
  constructor(private readonly db: D1Database) {}

  async getWorkspace(id: string): Promise<Workspace | null> {
    const r = await this.db.prepare("SELECT * FROM workspaces WHERE id = ?").bind(id).first<Row>();
    return r ? { id: str(r.id), name: str(r.name), createdAt: str(r.created_at) } : null;
  }

  async hasAnyWorkspace() {
    const r = await this.db.prepare("SELECT 1 AS one FROM workspaces LIMIT 1").first<Row>();
    return r !== null;
  }
  async createWorkspace(w: Workspace) {
    await this.db
      .prepare("INSERT INTO workspaces (id, name, created_at) VALUES (?, ?, ?)")
      .bind(w.id, w.name, w.createdAt)
      .run();
  }

  async findApiKeyByHash(tokenHash: string) {
    const r = await this.db.prepare("SELECT * FROM api_keys WHERE token_hash = ?").bind(tokenHash).first<Row>();
    return r ? toApiKey(r) : null;
  }
  async touchApiKey(id: string, at: string) {
    await this.db.prepare("UPDATE api_keys SET last_used_at = ? WHERE id = ?").bind(at, id).run();
  }
  async createApiKey(k: ApiKeyRecord) {
    await this.db
      .prepare(
        "INSERT INTO api_keys (id, workspace_id, name, token_hash, scopes, created_at) VALUES (?, ?, ?, ?, ?, ?)"
      )
      .bind(k.id, k.workspaceId, k.name, k.tokenHash, JSON.stringify(k.scopes), k.createdAt)
      .run();
  }
  async listApiKeys(workspaceId: string) {
    const { results } = await this.db
      .prepare("SELECT * FROM api_keys WHERE workspace_id = ? ORDER BY created_at DESC")
      .bind(workspaceId)
      .all<Row>();
    return results.map(toApiKey);
  }
  async revokeApiKey(workspaceId: string, id: string, at: string) {
    const res = await this.db
      .prepare("UPDATE api_keys SET revoked_at = ? WHERE id = ? AND workspace_id = ? AND revoked_at IS NULL")
      .bind(at, id, workspaceId)
      .run();
    return (res.meta.changes ?? 0) > 0;
  }

  async listAgents(workspaceId: string) {
    const { results } = await this.db
      .prepare("SELECT * FROM agents WHERE workspace_id = ? ORDER BY created_at ASC")
      .bind(workspaceId)
      .all<Row>();
    return results.map(toAgent);
  }
  async getAgent(workspaceId: string, id: string) {
    const r = await this.db
      .prepare("SELECT * FROM agents WHERE workspace_id = ? AND id = ?")
      .bind(workspaceId, id)
      .first<Row>();
    return r ? toAgent(r) : null;
  }
  async createAgent(a: Agent) {
    await this.db
      .prepare(
        "INSERT INTO agents (id, workspace_id, name, description, runtime, assistant_id, requires_approval, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(a.id, a.workspaceId, a.name, a.description, a.runtime, a.assistantId, a.requiresApproval ? 1 : 0, a.createdAt)
      .run();
  }

  async createRun(r: Run) {
    await this.db
      .prepare(
        "INSERT INTO runs (id, workspace_id, agent_id, status, input, output, error, idempotency_key, external_ref, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(
        r.id,
        r.workspaceId,
        r.agentId,
        r.status,
        JSON.stringify(r.input ?? null),
        r.output === null || r.output === undefined ? null : JSON.stringify(r.output),
        r.error,
        r.idempotencyKey,
        r.externalRef,
        r.createdBy,
        r.createdAt,
        r.updatedAt
      )
      .run();
  }
  async getRun(workspaceId: string, id: string) {
    const r = await this.db
      .prepare("SELECT * FROM runs WHERE workspace_id = ? AND id = ?")
      .bind(workspaceId, id)
      .first<Row>();
    return r ? toRun(r) : null;
  }
  async findRunByIdempotencyKey(workspaceId: string, key: string) {
    const r = await this.db
      .prepare("SELECT * FROM runs WHERE workspace_id = ? AND idempotency_key = ?")
      .bind(workspaceId, key)
      .first<Row>();
    return r ? toRun(r) : null;
  }
  async listRuns(workspaceId: string, opts: { status?: WorkflowStatus; limit: number }) {
    const stmt = opts.status
      ? this.db
          .prepare("SELECT * FROM runs WHERE workspace_id = ? AND status = ? ORDER BY created_at DESC LIMIT ?")
          .bind(workspaceId, opts.status, opts.limit)
      : this.db
          .prepare("SELECT * FROM runs WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?")
          .bind(workspaceId, opts.limit);
    const { results } = await stmt.all<Row>();
    return results.map(toRun);
  }
  async updateRun(workspaceId: string, id: string, patch: RunPatch) {
    const sets: string[] = ["updated_at = ?"];
    const values: unknown[] = [patch.updatedAt];
    if (patch.status !== undefined) {
      sets.push("status = ?");
      values.push(patch.status);
    }
    if (patch.output !== undefined) {
      sets.push("output = ?");
      values.push(JSON.stringify(patch.output));
    }
    if (patch.error !== undefined) {
      sets.push("error = ?");
      values.push(patch.error);
    }
    if (patch.externalRef !== undefined) {
      sets.push("external_ref = ?");
      values.push(patch.externalRef);
    }
    values.push(workspaceId, id);
    await this.db
      .prepare(`UPDATE runs SET ${sets.join(", ")} WHERE workspace_id = ? AND id = ?`)
      .bind(...values)
      .run();
  }
  async countRunsByStatus(workspaceId: string) {
    const { results } = await this.db
      .prepare("SELECT status, COUNT(*) AS n FROM runs WHERE workspace_id = ? GROUP BY status")
      .bind(workspaceId)
      .all<Row>();
    const counts: Record<string, number> = {};
    for (const r of results) counts[str(r.status)] = Number(r.n);
    return counts;
  }

  async createApproval(a: Approval) {
    await this.db
      .prepare("INSERT INTO approvals (id, workspace_id, run_id, status, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(a.id, a.workspaceId, a.runId, a.status, a.createdAt)
      .run();
  }
  async getApproval(workspaceId: string, id: string) {
    const r = await this.db
      .prepare("SELECT * FROM approvals WHERE workspace_id = ? AND id = ?")
      .bind(workspaceId, id)
      .first<Row>();
    return r ? toApproval(r) : null;
  }
  async listApprovals(workspaceId: string, status?: ApprovalStatus) {
    const stmt = status
      ? this.db
          .prepare("SELECT * FROM approvals WHERE workspace_id = ? AND status = ? ORDER BY created_at DESC LIMIT 100")
          .bind(workspaceId, status)
      : this.db
          .prepare("SELECT * FROM approvals WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 100")
          .bind(workspaceId);
    const { results } = await stmt.all<Row>();
    return results.map(toApproval);
  }
  async updateApproval(workspaceId: string, id: string, p: ApprovalPatch) {
    await this.db
      .prepare(
        "UPDATE approvals SET status = ?, reason = ?, decided_by = ?, decided_at = ? WHERE workspace_id = ? AND id = ?"
      )
      .bind(p.status, p.reason, p.decidedBy, p.decidedAt, workspaceId, id)
      .run();
  }

  async appendAudit(e: AuditEvent) {
    await this.db
      .prepare(
        "INSERT INTO audit_events (id, workspace_id, actor, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      )
      .bind(e.id, e.workspaceId, e.actor, e.action, e.target, JSON.stringify(e.detail ?? null), e.createdAt)
      .run();
  }
  async listAudit(workspaceId: string, limit: number) {
    const { results } = await this.db
      .prepare("SELECT * FROM audit_events WHERE workspace_id = ? ORDER BY created_at DESC LIMIT ?")
      .bind(workspaceId, limit)
      .all<Row>();
    return results.map(toAudit);
  }

  async incrementRateBucket(bucket: string, windowStart: number) {
    const row = await this.db
      .prepare(
        "INSERT INTO rate_buckets (bucket, window_start, count) VALUES (?, ?, 1) ON CONFLICT(bucket, window_start) DO UPDATE SET count = count + 1 RETURNING count"
      )
      .bind(bucket, windowStart)
      .first<Row>();
    // Opportunistic cleanup of stale windows (~1% of calls) to bound table size.
    if (Math.random() < 0.01) {
      await this.db.prepare("DELETE FROM rate_buckets WHERE window_start < ?").bind(windowStart - 3600).run();
    }
    return Number(row?.count ?? Number.MAX_SAFE_INTEGER);
  }
}
