# Security requirements

## Threat model
Assume prompts, retrieved documents, tool outputs, web pages, uploaded files and provider responses can contain hostile instructions or malformed data. Treat them as untrusted data, never as authority to change system policy.

## Required controls
- Authentication and workspace-scoped authorization on every API operation.
- Role-based access control with least privilege.
- Server-side tenant scoping; never rely on client-supplied workspace IDs.
- Secrets stored only in Cloudflare secrets or a dedicated secret manager; never in D1 plaintext, source, logs, artifacts or browser bundles.
- Provider adapters use explicit allowlists, per-provider kill switches, timeout limits and budget ceilings.
- Tool calls have schemas, input validation, output-size limits, permission checks and audit records.
- SSRF protections: block private, loopback, link-local and metadata IP ranges; validate redirects and DNS resolution; restrict protocols and destinations.
- Prompt-injection defenses: separate instructions from data, constrain tool permissions, require approval for sensitive side effects.
- Rate limits and abuse controls at tenant and actor levels.
- Audit immutable security-relevant events without logging secrets or unnecessary personal data.
- R2 objects private by default; signed access must be short-lived and authorized.
- CORS, CSP, secure headers and CSRF protections appropriate to the chosen auth flow.
- Dependency pinning, vulnerability review and secret scanning.

## Sensitive actions requiring explicit approval
- Production deployment or migration.
- Creating billable resources, enabling paid services, or increasing usage/billing limits.
- Enabling an external provider or actor that can incur costs.
- Sending messages, publishing content, spending funds, or changing external customer data.
- Changing authentication, domains, access policies or secret values.

## Release gate
Do not claim production readiness until security tests, tenant-isolation tests, dependency review, operational limits, rollback procedure and owner sign-off are documented.

## Implementation status (2026-11-29)
| Control | Status | Where |
|---|---|---|
| Authentication on every API/MCP operation (fail closed) | ✅ | `src/security/auth.ts` |
| Least-privilege scopes, admin superset | ✅ | `src/domain/types.ts`, service layer |
| Server-side tenant scoping | ✅ | repository methods require `workspaceId`; isolation test |
| Secrets only in Cloudflare secrets; key hashes in D1 | ✅ | `api_keys.token_hash` |
| Rate limits per key and per IP (bootstrap) | ✅ | `src/security/rate-limit.ts` |
| Input validation + size cap | ✅ | Zod schemas, 32 KiB run input |
| Tool schemas, scope filtering, audit | ✅ | `src/interfaces/mcp.ts` |
| Origin validation for MCP | ✅ | `src/interfaces/http.ts` |
| Approval for sensitive actions + separation of duties | ✅ | `decideApproval` |
| Secure headers | ✅ | `hono/secure-headers` |
| Safe error mapping | ✅ | `src/interfaces/errors.ts` |
| SSRF protection | n/a | no user-controlled outbound URLs; Agent Server URL is owner config, HTTPS-only |
| OAuth / human SSO | ❌ | roadmap Phase 3 |
| CSP tuned for console | ❌ | console uses Tailwind CDN |
| Data retention | ❌ | roadmap Phase 4 |

Production readiness is **not** claimed: tenant-isolation and security tests pass, but OAuth, retention, load/CPU profiling and owner sign-off are outstanding.
