export const workflowStatuses = [
  "draft",
  "queued",
  "running",
  "waiting_approval",
  "succeeded",
  "failed",
  "cancelled"
] as const;

export type WorkflowStatus = (typeof workflowStatuses)[number];

const transitions: Readonly<Record<WorkflowStatus, readonly WorkflowStatus[]>> = {
  draft: ["queued", "cancelled"],
  queued: ["running", "cancelled", "failed"],
  running: ["waiting_approval", "succeeded", "failed", "cancelled"],
  waiting_approval: ["running", "cancelled", "failed"],
  succeeded: [],
  failed: [],
  cancelled: []
};

export function canTransition(from: WorkflowStatus, to: WorkflowStatus): boolean {
  return transitions[from].includes(to);
}

export function transitionWorkflow(from: WorkflowStatus, to: WorkflowStatus): WorkflowStatus {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid workflow transition: ${from} -> ${to}`);
  }
  return to;
}
