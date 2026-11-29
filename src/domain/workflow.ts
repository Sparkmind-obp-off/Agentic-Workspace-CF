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
  queued: ["running", "waiting_approval", "cancelled", "failed"],
  running: ["waiting_approval", "succeeded", "failed", "cancelled"],
  waiting_approval: ["queued", "running", "cancelled", "failed"],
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

export function isTerminal(status: WorkflowStatus): boolean {
  return transitions[status].length === 0;
}
