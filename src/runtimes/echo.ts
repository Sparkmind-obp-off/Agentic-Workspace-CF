import type { Agent, Run } from "../domain/types.js";
import type { RuntimeAdapter, RuntimeHealth, RuntimeUpdate } from "./runtime.js";

/**
 * Zero-cost diagnostic runtime. It performs no inference and calls no
 * external service; it echoes the input so the control plane (auth, policy,
 * approvals, audit, MCP, REST) can be verified end-to-end without paid APIs.
 */
export class EchoRuntime implements RuntimeAdapter {
  readonly id = "echo";
  readonly configured = true;

  async dispatch(run: Run, _agent: Agent): Promise<RuntimeUpdate> {
    return {
      status: "succeeded",
      output: { echo: run.input, runtime: "echo", note: "Diagnostic runtime: no model was called." }
    };
  }

  async health(): Promise<RuntimeHealth> {
    return { id: this.id, configured: true, healthy: true, detail: "Built-in diagnostic runtime" };
  }
}
