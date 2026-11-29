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

export interface RunPatch {
  status?: WorkflowStatus;
  output?: unknown;
  error?: string | null;
  externalRef?: string | null;
  updatedAt: string;
}

export interface ApprovalPatch {
  status: ApprovalStatus;
  reason: string | null;
  decidedBy: string;
  decidedAt: string;
}

/**
 * Persistence port. Every read/write that touches tenant data takes an
 * explicit workspaceId so isolation is enforced at the storage boundary.
 */
export interface Repository {
  getWorkspace(id: string): Promise<Workspace | null>;
  hasAnyWorkspace(): Promise<boolean>;
  createWorkspace(workspace: Workspace): Promise<void>;

  findApiKeyByHash(tokenHash: string): Promise<ApiKeyRecord | null>;
  touchApiKey(id: string, at: string): Promise<void>;
  createApiKey(record: ApiKeyRecord): Promise<void>;
  listApiKeys(workspaceId: string): Promise<ApiKeyRecord[]>;
  revokeApiKey(workspaceId: string, id: string, at: string): Promise<boolean>;

  listAgents(workspaceId: string): Promise<Agent[]>;
  getAgent(workspaceId: string, id: string): Promise<Agent | null>;
  createAgent(agent: Agent): Promise<void>;

  createRun(run: Run): Promise<void>;
  getRun(workspaceId: string, id: string): Promise<Run | null>;
  findRunByIdempotencyKey(workspaceId: string, key: string): Promise<Run | null>;
  listRuns(workspaceId: string, opts: { status?: WorkflowStatus; limit: number }): Promise<Run[]>;
  updateRun(workspaceId: string, id: string, patch: RunPatch): Promise<void>;
  countRunsByStatus(workspaceId: string): Promise<Record<string, number>>;

  createApproval(approval: Approval): Promise<void>;
  getApproval(workspaceId: string, id: string): Promise<Approval | null>;
  listApprovals(workspaceId: string, status?: ApprovalStatus): Promise<Approval[]>;
  updateApproval(workspaceId: string, id: string, patch: ApprovalPatch): Promise<void>;

  appendAudit(event: AuditEvent): Promise<void>;
  listAudit(workspaceId: string, limit: number): Promise<AuditEvent[]>;

  /** Atomically increments a fixed-window counter and returns the new count. */
  incrementRateBucket(bucket: string, windowStart: number): Promise<number>;
}
