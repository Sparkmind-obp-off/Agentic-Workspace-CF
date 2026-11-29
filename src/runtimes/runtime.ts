import type { Agent, Run } from "../domain/types.js";
import type { WorkflowStatus } from "../domain/workflow.js";

/** Result of dispatching or polling an execution on a runtime. */
export interface RuntimeUpdate {
  status: Extract<WorkflowStatus, "queued" | "running" | "waiting_approval" | "succeeded" | "failed" | "cancelled">;
  output?: unknown;
  error?: string;
  externalRef?: string;
}

export interface RuntimeHealth {
  id: string;
  configured: boolean;
  healthy: boolean | null;
  detail: string;
}

/**
 * Execution runtime port. The workspace never re-implements agent execution;
 * it hands runs to an adapter (LangGraph Agent Server, diagnostic echo, ...)
 * and stores only a reference plus the latest known status.
 */
export interface RuntimeAdapter {
  readonly id: string;
  readonly configured: boolean;
  dispatch(run: Run, agent: Agent): Promise<RuntimeUpdate>;
  /** Refresh status for a non-terminal run that has an externalRef. */
  poll?(run: Run, agent: Agent): Promise<RuntimeUpdate>;
  cancel?(run: Run, agent: Agent): Promise<void>;
  health(): Promise<RuntimeHealth>;
}

export type RuntimeRegistry = Partial<Record<Agent["runtime"], RuntimeAdapter>>;
