import type { Principal, Scope } from "../domain/types.js";
import type { Repository } from "../application/repository.js";
import { sha256Hex } from "./crypto.js";

export class AuthError extends Error {
  constructor(
    public readonly status: 401 | 403,
    message: string
  ) {
    super(message);
    this.name = "AuthError";
  }
}

const TOKEN_PATTERN = /^[A-Za-z0-9_\-]{20,200}$/;
const TOUCH_INTERVAL_MS = 15 * 60 * 1000;

export function extractBearer(header: string | null | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  if (!token || !TOKEN_PATTERN.test(token)) return null;
  return token;
}

/**
 * Fail-closed authentication: any missing, malformed, unknown or revoked
 * credential results in a 401. Workspace comes from the stored key, never
 * from client input.
 */
export async function authenticate(
  repo: Repository,
  authorizationHeader: string | null | undefined,
  now: () => string = () => new Date().toISOString()
): Promise<Principal> {
  const token = extractBearer(authorizationHeader);
  if (!token) throw new AuthError(401, "Missing or malformed bearer token");

  const record = await repo.findApiKeyByHash(await sha256Hex(token));
  if (!record || record.revokedAt) throw new AuthError(401, "Invalid or revoked credential");

  // Throttle last_used_at writes (one per key per 15 min) to protect the D1 free-tier write quota.
  const at = now();
  const last = record.lastUsedAt ? Date.parse(record.lastUsedAt) : Number.NaN;
  if (Number.isNaN(last) || Date.parse(at) - last >= TOUCH_INTERVAL_MS) {
    await repo.touchApiKey(record.id, at);
  }
  return {
    keyId: record.id,
    workspaceId: record.workspaceId,
    name: record.name,
    scopes: record.scopes
  };
}

export function hasScope(principal: Principal, scope: Scope): boolean {
  return principal.scopes.includes("admin") || principal.scopes.includes(scope);
}

export function requireScope(principal: Principal, scope: Scope): void {
  if (!hasScope(principal, scope)) {
    throw new AuthError(403, `Missing required scope: ${scope}`);
  }
}
