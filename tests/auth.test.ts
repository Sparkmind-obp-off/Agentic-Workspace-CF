import { describe, expect, it } from "vitest";
import { AuthError, authenticate, extractBearer, hasScope, requireScope } from "../src/security/auth.js";
import { checkRateLimit } from "../src/security/rate-limit.js";
import { MemoryRepository } from "../src/infrastructure/memory-repository.js";
import { setup } from "./helpers.js";

describe("authentication (fail closed)", () => {
  it("rejects missing, malformed and non-bearer headers", () => {
    expect(extractBearer(undefined)).toBeNull();
    expect(extractBearer("")).toBeNull();
    expect(extractBearer("Basic abc")).toBeNull();
    expect(extractBearer("Bearer short")).toBeNull();
    expect(extractBearer("Bearer has spaces in it xxxxxxxxxxxxxxxx")).toBeNull();
    expect(extractBearer("Bearer aw_0123456789abcdef0123")).toBe("aw_0123456789abcdef0123");
  });

  it("rejects unknown tokens with 401", async () => {
    const repo = new MemoryRepository();
    await expect(authenticate(repo, "Bearer aw_unknown_token_value_123456")).rejects.toMatchObject({ status: 401 });
  });

  it("resolves the workspace from the stored key and never stores the raw token", async () => {
    const { repo, boot, owner } = await setup();
    expect(owner.workspaceId).toBe(boot.workspace.id);
    for (const k of repo.apiKeys.values()) expect(k.tokenHash).not.toContain(boot.token);
  });

  it("throttles last_used_at writes to protect the D1 free-tier write quota", async () => {
    const { repo, boot } = await setup();
    for (const k of repo.apiKeys.values()) k.lastUsedAt = null; // setup() already authenticated with the real clock
    let touches = 0;
    const original = repo.touchApiKey.bind(repo);
    repo.touchApiKey = async (id, at) => {
      touches++;
      return original(id, at);
    };
    const t0 = "2026-11-29T00:00:00.000Z";
    await authenticate(repo, `Bearer ${boot.token}`, () => t0);
    await authenticate(repo, `Bearer ${boot.token}`, () => "2026-11-29T00:05:00.000Z");
    expect(touches).toBe(1);
    await authenticate(repo, `Bearer ${boot.token}`, () => "2026-11-29T00:20:00.000Z");
    expect(touches).toBe(2);
  });

  it("rejects revoked keys", async () => {
    const { service, owner, keyWith, repo } = await setup();
    const { token, principal } = await keyWith(["runs:read"]);
    await service.revokeApiKey(owner, principal.keyId);
    await expect(authenticate(repo, `Bearer ${token}`)).rejects.toBeInstanceOf(AuthError);
  });

  it("enforces scopes with admin as superset", async () => {
    const { owner, keyWith } = await setup();
    const { principal } = await keyWith(["runs:read"]);
    expect(hasScope(owner, "audit:read")).toBe(true);
    expect(hasScope(principal, "runs:read")).toBe(true);
    expect(() => requireScope(principal, "runs:write")).toThrow(/Missing required scope/);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit within a window then blocks", async () => {
    const repo = new MemoryRepository();
    const now = 1_700_000_000_000;
    for (let i = 0; i < 3; i++) expect((await checkRateLimit(repo, "k", 3, 60, now)).allowed).toBe(true);
    const blocked = await checkRateLimit(repo, "k", 3, 60, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect((await checkRateLimit(repo, "k", 3, 60, now + 61_000)).allowed).toBe(true);
  });
});
