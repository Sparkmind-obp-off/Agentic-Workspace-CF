import { describe, expect, it } from "vitest";
import { canTransition, transitionWorkflow, type WorkflowStatus } from "../src/domain/workflow.js";

describe("workflow lifecycle", () => {
  it("allows a draft workflow to be queued", () => {
    expect(canTransition("draft", "queued")).toBe(true);
    expect(transitionWorkflow("draft", "queued")).toBe("queued");
  });

  it("requires a running workflow before it can succeed", () => {
    expect(canTransition("queued", "succeeded")).toBe(false);
    expect(() => transitionWorkflow("queued", "succeeded")).toThrow();
  });

  it("can pause a running workflow for approval and resume it", () => {
    expect(transitionWorkflow("running", "waiting_approval")).toBe("waiting_approval");
    expect(transitionWorkflow("waiting_approval", "running")).toBe("running");
  });

  it("does not allow terminal workflows to transition again", () => {
    const terminal: WorkflowStatus[] = ["succeeded", "failed", "cancelled"];
    for (const status of terminal) {
      expect(canTransition(status, "running")).toBe(false);
    }
  });

  it("supports a pre-dispatch approval gate (queued -> waiting_approval -> queued)", () => {
    expect(transitionWorkflow("queued", "waiting_approval")).toBe("waiting_approval");
    expect(transitionWorkflow("waiting_approval", "queued")).toBe("queued");
  });

  it("allows cancellation before completion", () => {
    expect(transitionWorkflow("queued", "cancelled")).toBe("cancelled");
    expect(transitionWorkflow("running", "cancelled")).toBe("cancelled");
  });
});
