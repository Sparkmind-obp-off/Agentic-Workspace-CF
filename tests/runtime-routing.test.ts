import { describe, expect, it } from "vitest";
import { resolveRuntime, type RuntimeSelection } from "../src/application/runtime-routing.js";

describe("runtime routing", () => {
  it("defaults to the native Cloudflare runtime", () => {
    expect(resolveRuntime(undefined, {})).toEqual({ kind: "cloudflare_native" });
  });

  it("allows LangGraph only when explicitly enabled and configured", () => {
    const selection: RuntimeSelection = { kind: "langgraph" };
    expect(resolveRuntime(selection, {
      langgraphEnabled: true,
      langgraphBaseUrl: "https://langgraph.example.com"
    })).toEqual({
      kind: "langgraph",
      baseUrl: "https://langgraph.example.com"
    });
  });

  it("rejects LangGraph when the owner has not enabled it", () => {
    expect(() => resolveRuntime({ kind: "langgraph" }, {
      langgraphEnabled: false,
      langgraphBaseUrl: "https://langgraph.example.com"
    })).toThrow("LangGraph runtime is not enabled");
  });

  it("rejects LangGraph when no deployment URL is configured", () => {
    expect(() => resolveRuntime({ kind: "langgraph" }, {
      langgraphEnabled: true
    })).toThrow("LangGraph deployment URL is not configured");
  });

  it("rejects non-HTTPS LangGraph deployment URLs", () => {
    expect(() => resolveRuntime({ kind: "langgraph" }, {
      langgraphEnabled: true,
      langgraphBaseUrl: "http://langgraph.example.com"
    })).toThrow("must use HTTPS");
  });
});
