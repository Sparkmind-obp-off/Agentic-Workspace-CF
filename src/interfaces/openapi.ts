import { agentRuntimes, scopes } from "../domain/types.js";
import { workflowStatuses } from "../domain/workflow.js";
import { MCP_SERVER_INFO } from "./mcp.js";

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: unknown) => ({ "application/json": { schema } });
const errorResponses = {
  "400": { description: "Validation error", content: json(ref("Error")) },
  "401": { description: "Missing/invalid bearer token", content: json(ref("Error")) },
  "403": { description: "Missing scope", content: json(ref("Error")) },
  "404": { description: "Not found", content: json(ref("Error")) },
  "409": { description: "Conflict", content: json(ref("Error")) },
  "429": { description: "Rate limited", content: json(ref("Error")) }
};
const op = (summary: string, scope: string | null, extra: Record<string, unknown> = {}) => ({
  summary,
  ...(scope ? { description: `Required scope: \`${scope}\` (or \`admin\`).` } : {}),
  responses: { "200": { description: "OK" }, ...errorResponses },
  ...extra
});
const idParam = { name: "id", in: "path", required: true, schema: { type: "string" } };

/** Hand-maintained OpenAPI 3.1 document for REST v1 (contract-tested in tests/http.test.ts). */
export function openApiDocument(origin: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Agentic Workspace CF API",
      version: MCP_SERVER_INFO.version,
      description:
        "Control-plane REST API. The same application services back the MCP endpoint at POST /mcp (Streamable HTTP, stateless, JSON responses)."
    },
    servers: [{ url: origin }],
    security: [{ bearerAuth: [] }],
    paths: {
      "/health": { get: { ...op("Liveness", null), security: [] } },
      "/api/v1/bootstrap": {
        post: {
          ...op("One-time workspace bootstrap (requires X-Bootstrap-Token header matching BOOTSTRAP_TOKEN secret)", null),
          security: []
        }
      },
      "/api/v1/workspace": { get: op("Workspace overview", "workspace:read") },
      "/api/v1/agents": {
        get: op("List agents", "workspace:read"),
        post: op("Create agent", "agents:write", { requestBody: { required: true, content: json(ref("CreateAgent")) } })
      },
      "/api/v1/agents/{id}": { get: op("Get agent", "workspace:read", { parameters: [idParam] }) },
      "/api/v1/runs": {
        get: op("List runs", "runs:read", {
          parameters: [
            { name: "status", in: "query", schema: { type: "string", enum: workflowStatuses } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } }
          ]
        }),
        post: op("Submit run", "runs:write", {
          parameters: [{ name: "Idempotency-Key", in: "header", schema: { type: "string", minLength: 8, maxLength: 128 } }],
          requestBody: { required: true, content: json(ref("SubmitRun")) }
        })
      },
      "/api/v1/runs/{id}": {
        get: op("Get run (refresh=true polls the external runtime)", "runs:read", {
          parameters: [idParam, { name: "refresh", in: "query", schema: { type: "boolean" } }]
        })
      },
      "/api/v1/runs/{id}/cancel": { post: op("Cancel run", "runs:write", { parameters: [idParam] }) },
      "/api/v1/approvals": {
        get: op("List approvals", "runs:read", {
          parameters: [{ name: "status", in: "query", schema: { type: "string", enum: ["pending", "approved", "rejected"] } }]
        })
      },
      "/api/v1/approvals/{id}/decision": {
        post: op("Approve or reject", "approvals:write", {
          parameters: [idParam],
          requestBody: { required: true, content: json(ref("Decision")) }
        })
      },
      "/api/v1/providers": { get: op("Provider/framework registry with live configuration state", "providers:read") },
      "/api/v1/runtimes": { get: op("Runtime health", "providers:read") },
      "/api/v1/audit": { get: op("Audit log", "audit:read") },
      "/api/v1/keys": {
        get: op("List API keys (hashes never returned)", "admin"),
        post: op("Create scoped API key (token returned once)", "admin", {
          requestBody: { required: true, content: json(ref("CreateKey")) }
        })
      },
      "/api/v1/keys/{id}": { delete: op("Revoke API key", "admin", { parameters: [idParam] }) },
      "/mcp": {
        post: op("MCP Streamable HTTP endpoint (JSON-RPC 2.0). Tools are filtered by key scopes.", "any valid key")
      }
    },
    components: {
      securitySchemes: { bearerAuth: { type: "http", scheme: "bearer" } },
      schemas: {
        Error: {
          type: "object",
          properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" } } } }
        },
        CreateAgent: {
          type: "object",
          required: ["name", "runtime"],
          properties: {
            name: { type: "string", maxLength: 80 },
            description: { type: "string", maxLength: 500 },
            runtime: { type: "string", enum: agentRuntimes },
            assistantId: { type: "string", description: "LangGraph assistant/graph id (required for langgraph)" },
            requiresApproval: { type: "boolean" }
          }
        },
        SubmitRun: {
          type: "object",
          required: ["agentId"],
          properties: {
            agentId: { type: "string" },
            input: { description: "Arbitrary JSON (max 32 KiB)" },
            idempotencyKey: { type: "string", minLength: 8, maxLength: 128 }
          }
        },
        Decision: {
          type: "object",
          required: ["decision"],
          properties: { decision: { type: "string", enum: ["approve", "reject"] }, reason: { type: "string" } }
        },
        CreateKey: {
          type: "object",
          required: ["name", "scopes"],
          properties: { name: { type: "string" }, scopes: { type: "array", items: { type: "string", enum: scopes } } }
        }
      }
    }
  };
}
