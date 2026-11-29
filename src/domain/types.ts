import type { WorkflowStatus } from "./workflow.js";

/**
 * Least-privilege scopes. `admin` implies every other scope and must only be
 * issued to the workspace owner.
 */
export const scopes = [
  "workspace:read",
  "agents:write",
  "runs:read",
  "runs:write",
  "approvals:write",
  "providers:read",
  "audit:read",
  "admin"
] as const;

export type Scope = (typeof scopes)[number];

export function isScope(value: string): value is Scope {
  return (scopes as readonly string[]).includes(value);
}

/** Authenticated caller. The workspace is always derived server-side from the credential. */
export interface Principal {
  keyId: string;
  workspaceId: string;
  name: string;
  scopes: readonly Scope[];
}

export const agentRuntimes = ["echo", "langgraph", "none"] as const;
export type AgentRuntime = (typeof agentRuntimes)[number];

export interface Workspace {
  id: string;
  name: string;
  createdAt: string;
}

export interface Agent {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  runtime: AgentRuntime;
  /** LangGraph assistant/graph id when runtime = langgraph. */
  assistantId: string | null;
  requiresApproval: boolean;
  createdAt: string;
}

export interface Run {
  id: string;
  workspaceId: string;
  agentId: string;
  status: WorkflowStatus;
  input: unknown;
  output: unknown;
  error: string | null;
  idempotencyKey: string | null;
  /** Reference to the external execution (e.g. LangGraph `thread_id/run_id`). */
  externalRef: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ApprovalStatus = "pending" | "approved" | "rejected";

export interface Approval {
  id: string;
  workspaceId: string;
  runId: string;
  status: ApprovalStatus;
  reason: string | null;
  decidedBy: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface AuditEvent {
  id: string;
  workspaceId: string;
  actor: string;
  action: string;
  target: string | null;
  detail: unknown;
  createdAt: string;
}

export interface ApiKeyRecord {
  id: string;
  workspaceId: string;
  name: string;
  tokenHash: string;
  scopes: Scope[];
  createdAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
}

export class DomainError extends Error {
  constructor(
    public readonly code: "not_found" | "conflict" | "invalid" | "forbidden" | "unavailable",
    message: string
  ) {
    super(message);
    this.name = "DomainError";
  }
}
