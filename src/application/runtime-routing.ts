export type RuntimeSelection =
  | { kind: "cloudflare_native" }
  | { kind: "langgraph" };

export type RuntimeEnvironment = {
  langgraphEnabled?: boolean;
  langgraphBaseUrl?: string;
};

export type ResolvedRuntime =
  | { kind: "cloudflare_native" }
  | { kind: "langgraph"; baseUrl: string };

export function resolveRuntime(
  selection: RuntimeSelection | undefined,
  environment: RuntimeEnvironment
): ResolvedRuntime {
  if (!selection || selection.kind === "cloudflare_native") {
    return { kind: "cloudflare_native" };
  }

  if (!environment.langgraphEnabled) {
    throw new Error("LangGraph runtime is not enabled");
  }

  const configuredUrl = environment.langgraphBaseUrl?.trim();
  if (!configuredUrl) {
    throw new Error("LangGraph deployment URL is not configured");
  }

  let parsed: URL;
  try {
    parsed = new URL(configuredUrl);
  } catch {
    throw new Error("LangGraph deployment URL is invalid");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("LangGraph deployment URL must use HTTPS");
  }

  return {
    kind: "langgraph",
    baseUrl: parsed.toString().replace(/\/$/, "")
  };
}
