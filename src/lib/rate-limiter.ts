/**
 * Sliding-window in-memory rate limiter
 *
 * No external dependencies. Uses a Map keyed by IP address.
 * Safe for single-process Node.js — Map operations are synchronous.
 */

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  /** The configured limit for this check — forwarded to getRateLimitHeaders */
  limit: number;
}

const store = new Map<string, RateLimitEntry>();

const DEFAULT_LIMIT = 10;
const DEFAULT_WINDOW_MS = 60_000; // 60 seconds

/**
 * Remove entries that have already passed their reset time.
 * Called at the top of checkRateLimit to prevent unbounded Map growth.
 */
function cleanup(now: number): void {
  for (const [key, entry] of store) {
    if (now > entry.resetAt) {
      store.delete(key);
    }
  }
}

export function checkRateLimit(
  ip: string,
  opts?: { limit?: number; windowMs?: number }
): RateLimitResult {
  const limit = opts?.limit ?? DEFAULT_LIMIT;
  const windowMs = opts?.windowMs ?? DEFAULT_WINDOW_MS;
  const now = Date.now();

  // Purge stale entries on every call
  cleanup(now);

  const existing = store.get(ip);

  if (!existing || now > existing.resetAt) {
    // First request in a new window
    const resetAt = now + windowMs;
    store.set(ip, { count: 1, resetAt });
    return { allowed: true, remaining: limit - 1, resetAt, limit };
  }

  // Within an existing window
  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt, limit };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: limit - existing.count,
    resetAt: existing.resetAt,
    limit,
  };
}

export function getRateLimitHeaders(result: RateLimitResult): {
  'X-RateLimit-Limit': string;
  'X-RateLimit-Remaining': string;
  'X-RateLimit-Reset': string;
  'Retry-After'?: string;
} {
  const resetSeconds = Math.ceil(result.resetAt / 1000).toString();
  const headers: {
    'X-RateLimit-Limit': string;
    'X-RateLimit-Remaining': string;
    'X-RateLimit-Reset': string;
    'Retry-After'?: string;
  } = {
    'X-RateLimit-Limit': result.limit.toString(),
    'X-RateLimit-Remaining': result.remaining.toString(),
    'X-RateLimit-Reset': resetSeconds,
  };

  if (!result.allowed) {
    const retryAfterSeconds = Math.ceil((result.resetAt - Date.now()) / 1000);
    headers['Retry-After'] = Math.max(0, retryAfterSeconds).toString();
  }

  return headers;
}
