/**
 * Capability-aware provider registry. Static facts (docs, license, cost
 * model) come from the research recorded in
 * docs/capabilities/PROVIDER-AND-FRAMEWORK-RESEARCH.md (verified 2026-11-29);
 * the `configured` flag is computed from the runtime environment so the UI
 * and MCP never show an integration as connected when it is not.
 */

export type CostModel = "free" | "free_tier_then_usage" | "paid" | "unverified";
export type Decision = "REUSE" | "CONFIGURE" | "INTEGRATE" | "UPGRADE" | "ENHANCE" | "BUILD" | "DEFER" | "REJECT";

export interface ProviderDescriptor {
  id: string;
  name: string;
  category: "runtime" | "observability" | "storage" | "protocol" | "inference" | "hosting";
  capabilities: string[];
  decision: Decision;
  costModel: CostModel;
  costNote: string;
  license: string;
  docs: string;
  auth: string;
  requiresOwnerApproval: boolean;
}

export interface ProviderStatus extends ProviderDescriptor {
  configured: boolean;
  statusDetail: string;
}

export interface ProviderEnvironment {
  hasD1: boolean;
  langgraphEnabled: boolean;
  langgraphUrl: boolean;
  langsmithKey: boolean;
}

export const providerCatalog: readonly ProviderDescriptor[] = [
  {
    id: "cloudflare-workers",
    name: "Cloudflare Pages Functions / Workers",
    category: "hosting",
    capabilities: ["http-api", "mcp-endpoint", "static-ui"],
    decision: "REUSE",
    costModel: "free_tier_then_usage",
    costNote: "Workers Free plan daily request limit applies; no paid plan is enabled by this project.",
    license: "Proprietary service",
    docs: "https://developers.cloudflare.com/workers/platform/limits/",
    auth: "Owner Cloudflare account (wrangler API token)",
    requiresOwnerApproval: false
  },
  {
    id: "cloudflare-d1",
    name: "Cloudflare D1",
    category: "storage",
    capabilities: ["workspace-metadata", "runs", "approvals", "audit", "rate-limit-counters"],
    decision: "REUSE",
    costModel: "free_tier_then_usage",
    costNote: "Free plan row-read/write/storage quotas; exceeding them fails rather than bills on the Free plan.",
    license: "Proprietary service",
    docs: "https://developers.cloudflare.com/d1/platform/pricing/",
    auth: "Worker binding DB",
    requiresOwnerApproval: false
  },
  {
    id: "mcp-typescript-sdk",
    name: "Model Context Protocol TypeScript SDK",
    category: "protocol",
    capabilities: ["mcp-server", "streamable-http", "tool-schemas"],
    decision: "REUSE",
    costModel: "free",
    costNote: "Open-source library.",
    license: "MIT (@modelcontextprotocol/sdk 1.32.2)",
    docs: "https://github.com/modelcontextprotocol/typescript-sdk",
    auth: "n/a",
    requiresOwnerApproval: false
  },
  {
    id: "langgraph-agent-server",
    name: "LangGraph / LangSmith Agent Server",
    category: "runtime",
    capabilities: ["agent-execution", "threads", "runs", "checkpointing", "human-in-the-loop", "streaming"],
    decision: "INTEGRATE",
    costModel: "free_tier_then_usage",
    costNote: "Agent Server listed under LangSmith Plus ($39/seat/mo + usage); Developer plan shows N/A. Requires owner approval.",
    license: "LangGraph OSS: MIT; Agent Server: proprietary service",
    docs: "https://www.langchain.com/pricing",
    auth: "LangSmith API key (X-Api-Key) as Cloudflare secret LANGSMITH_API_KEY",
    requiresOwnerApproval: true
  },
  {
    id: "langsmith-observability",
    name: "LangSmith tracing & evaluation",
    category: "observability",
    capabilities: ["tracing", "evaluation", "datasets", "monitoring"],
    decision: "REUSE",
    costModel: "free_tier_then_usage",
    costNote: "Developer plan: 1 seat, 5k base traces/mo, then pay-as-you-go. Traces are emitted by Agent Server, not by this Worker.",
    license: "Proprietary service",
    docs: "https://www.langchain.com/pricing",
    auth: "LangSmith API key (configured inside Agent Server)",
    requiresOwnerApproval: true
  },
  {
    id: "echo-runtime",
    name: "Built-in diagnostic echo runtime",
    category: "runtime",
    capabilities: ["control-plane-verification"],
    decision: "BUILD",
    costModel: "free",
    costNote: "No external calls.",
    license: "Project source",
    docs: "src/runtimes/echo.ts",
    auth: "n/a",
    requiresOwnerApproval: false
  },
  {
    id: "cloudflare-workers-ai",
    name: "Cloudflare Workers AI",
    category: "inference",
    capabilities: ["inference", "embeddings"],
    decision: "DEFER",
    costModel: "free_tier_then_usage",
    costNote: "Daily free allocation then usage billing; not bound until a use case and budget are approved.",
    license: "Proprietary service; model licenses vary",
    docs: "https://developers.cloudflare.com/workers-ai/platform/pricing/",
    auth: "Worker binding AI (not configured)",
    requiresOwnerApproval: true
  }
];

export function providerStatuses(env: ProviderEnvironment): ProviderStatus[] {
  return providerCatalog.map((p) => {
    switch (p.id) {
      case "cloudflare-workers":
      case "mcp-typescript-sdk":
      case "echo-runtime":
        return { ...p, configured: true, statusDetail: "Available" };
      case "cloudflare-d1":
        return { ...p, configured: env.hasD1, statusDetail: env.hasD1 ? "Binding DB present" : "Binding DB missing" };
      case "langgraph-agent-server": {
        const configured = env.langgraphEnabled && env.langgraphUrl && env.langsmithKey;
        const detail = !env.langgraphEnabled
          ? "Disabled"
          : !env.langgraphUrl
            ? "LANGGRAPH_BASE_URL not set"
            : !env.langsmithKey
              ? "LANGSMITH_API_KEY secret not set"
              : "Configured (live connectivity reported by /api/v1/runtimes)";
        return { ...p, configured, statusDetail: detail };
      }
      case "langsmith-observability":
        return {
          ...p,
          configured: env.langsmithKey,
          statusDetail: env.langsmithKey ? "Key present (used via Agent Server)" : "Not configured"
        };
      default:
        return { ...p, configured: false, statusDetail: "Not configured" };
    }
  });
}
