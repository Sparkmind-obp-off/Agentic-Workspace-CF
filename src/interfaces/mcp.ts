import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { CfWorkerJsonSchemaValidator } from "@modelcontextprotocol/sdk/validation/cfworker";
import { z } from "zod";
import type { Principal, Scope } from "../domain/types.js";
import { workflowStatuses } from "../domain/workflow.js";
import { hasScope } from "../security/auth.js";
import { agentRuntimes } from "../domain/types.js";
import type { WorkspaceService } from "../application/workspace-service.js";
import { toErrorPayload } from "./errors.js";

export const MCP_SERVER_INFO = { name: "agentic-workspace-cf", version: "0.2.0" } as const;

type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean };

async function asResult(fn: () => Promise<unknown> | unknown): Promise<ToolResult> {
  try {
    const value = await fn();
    return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
  } catch (error) {
    const { body } = toErrorPayload(error);
    return { content: [{ type: "text", text: JSON.stringify(body) }], isError: true };
  }
}

interface ToolDef {
  name: string;
  title: string;
  description: string;
  scope: Scope;
  readOnly: boolean;
  destructive?: boolean;
  inputSchema: Record<string, z.ZodType>;
  handler: (args: Record<string, unknown>) => Promise<unknown> | unknown;
}

/** Tool catalogue; each entry delegates to the shared WorkspaceService. */
export function toolDefinitions(service: WorkspaceService, p: Principal): ToolDef[] {
  return [
    {
      name: "workspace_overview",
      title: "Workspace overview",
      description: "Summary of the authenticated workspace: agents, run counts and pending approvals.",
      scope: "workspace:read",
      readOnly: true,
      inputSchema: {},
      handler: () => service.getWorkspaceOverview(p)
    },
    {
      name: "list_agents",
      title: "List agents",
      description: "List agents registered in the workspace and the runtime each one uses.",
      scope: "workspace:read",
      readOnly: true,
      inputSchema: {},
      handler: () => service.listAgents(p)
    },
    {
      name: "list_runs",
      title: "List runs",
      description: "List recent runs, optionally filtered by status.",
      scope: "runs:read",
      readOnly: true,
      inputSchema: {
        status: z.enum(workflowStatuses).optional().describe("Filter by run status"),
        limit: z.number().int().min(1).max(100).optional().describe("Max results (default 20)")
      },
      handler: (a) => service.listRuns(p, a)
    },
    {
      name: "get_run",
      title: "Get run",
      description: "Get status, output and error of a run. Set refresh=true to poll the external runtime.",
      scope: "runs:read",
      readOnly: true,
      inputSchema: {
        runId: z.string().min(1).max(100),
        refresh: z.boolean().optional()
      },
      handler: (a) => service.getRun(p, String(a.runId), { refresh: a.refresh === true })
    },
    {
      name: "list_approvals",
      title: "List approvals",
      description: "List approval requests (default: pending).",
      scope: "runs:read",
      readOnly: true,
      inputSchema: { status: z.enum(["pending", "approved", "rejected"]).optional() },
      handler: (a) => service.listApprovals(p, (a.status as "pending" | "approved" | "rejected" | undefined) ?? "pending")
    },
    {
      name: "list_providers",
      title: "List providers",
      description: "Provider/framework registry with capability, cost model, license and live configuration state.",
      scope: "providers:read",
      readOnly: true,
      inputSchema: {},
      handler: () => service.listProviders(p)
    },
    {
      name: "runtime_health",
      title: "Runtime health",
      description: "Health of configured execution runtimes (echo, LangGraph Agent Server).",
      scope: "providers:read",
      readOnly: true,
      inputSchema: {},
      handler: () => service.runtimeHealth(p)
    },
    {
      name: "submit_run",
      title: "Submit run",
      description:
        "Submit a task to an agent. Returns the run immediately; agents that require approval wait in 'waiting_approval'. Use idempotencyKey to make retries safe.",
      scope: "runs:write",
      readOnly: false,
      inputSchema: {
        agentId: z.string().min(1).max(100),
        input: z.unknown().describe("JSON input passed to the agent runtime"),
        idempotencyKey: z.string().min(8).max(128).optional()
      },
      handler: (a) => service.submitRun(p, a)
    },
    {
      name: "cancel_run",
      title: "Cancel run",
      description: "Cancel a non-terminal run (also cancels the remote runtime execution where supported).",
      scope: "runs:write",
      readOnly: false,
      destructive: true,
      inputSchema: { runId: z.string().min(1).max(100) },
      handler: (a) => service.cancelRun(p, String(a.runId))
    },
    {
      name: "decide_approval",
      title: "Decide approval",
      description: "Approve or reject a pending approval. The key that submitted the run cannot approve it (unless admin).",
      scope: "approvals:write",
      readOnly: false,
      inputSchema: {
        approvalId: z.string().min(1).max(100),
        decision: z.enum(["approve", "reject"]),
        reason: z.string().max(500).optional()
      },
      handler: (a) =>
        service.decideApproval(p, String(a.approvalId), { decision: a.decision, reason: a.reason })
    },
    {
      name: "create_agent",
      title: "Create agent",
      description: "Register an agent. runtime=langgraph requires assistantId of a LangGraph Agent Server assistant/graph.",
      scope: "agents:write",
      readOnly: false,
      inputSchema: {
        name: z.string().min(1).max(80),
        description: z.string().max(500).optional(),
        runtime: z.enum(agentRuntimes),
        assistantId: z.string().max(200).optional(),
        requiresApproval: z.boolean().optional()
      },
      handler: (a) => service.createAgent(p, a)
    }
  ];
}

/** Builds a per-request MCP server exposing only the tools the principal's scopes allow. */
export function buildMcpServer(service: WorkspaceService, p: Principal): McpServer {
  const server = new McpServer(MCP_SERVER_INFO, {
    capabilities: { tools: {} },
    jsonSchemaValidator: new CfWorkerJsonSchemaValidator(),
    instructions:
      "Agentic Workspace CF control plane. Tools are scoped to the workspace bound to your API key. Write tools are audited; some runs require human approval."
  });
  for (const tool of toolDefinitions(service, p)) {
    if (!hasScope(p, tool.scope)) continue;
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: {
          readOnlyHint: tool.readOnly,
          destructiveHint: tool.destructive ?? false,
          openWorldHint: false
        }
      },
      (args: Record<string, unknown>) => asResult(() => tool.handler(args ?? {}))
    );
  }
  return server;
}

/** Stateless Streamable HTTP handling: a fresh server + transport per request, JSON responses. */
export async function handleMcpRequest(request: Request, service: WorkspaceService, p: Principal): Promise<Response> {
  const server = buildMcpServer(service, p);
  // Omitting sessionIdGenerator selects the SDK's stateless mode.
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    // JSON response mode has fully resolved the body by now.
    void transport.close();
    void server.close();
  }
}
