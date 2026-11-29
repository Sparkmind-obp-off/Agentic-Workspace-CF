import type { Repository } from "../application/repository.js";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

/**
 * Fixed-window rate limiter backed by the repository (D1 in production), so
 * limits hold across Worker isolates.
 */
export async function checkRateLimit(
  repo: Repository,
  key: string,
  limit: number,
  windowSeconds: number,
  nowMs: number = Date.now()
): Promise<RateLimitResult> {
  const windowStart = Math.floor(nowMs / 1000 / windowSeconds) * windowSeconds;
  const count = await repo.incrementRateBucket(key, windowStart);
  return {
    allowed: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    resetAt: windowStart + windowSeconds
  };
}
