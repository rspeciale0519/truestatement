/**
 * In-memory, best-effort per-process limiter. It resets on deploy/restart and
 * is not shared across Vercel instances. Do not treat it as a hard quota.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_HITS = 30;

interface Bucket {
  hits: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip") || "unknown";
}

export function rateLimitAllow(key: string, now = Date.now()): boolean {
  const current = buckets.get(key);
  if (!current || now >= current.resetAt) {
    buckets.set(key, { hits: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (current.hits >= MAX_HITS) {
    return false;
  }
  current.hits += 1;
  return true;
}

export function resetRateLimits(): void {
  buckets.clear();
}

export const RATE_LIMIT_MAX = MAX_HITS;
export const RATE_LIMIT_WINDOW_MS = WINDOW_MS;
