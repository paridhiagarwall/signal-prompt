/**
 * Server-only, in-memory fixed-window rate limiter for the generation action —
 * the one endpoint that costs real money per call and has no auth requirement
 * (guests can generate too). Scoped to a single Node process: it resets on
 * restart and does not share state across serverless instances. That's a real
 * limitation for a multi-instance deployment (see README) — a correct
 * production setup needs a shared store (e.g. Upstash Redis). This is still
 * meaningfully better than no limit at all for the common single-instance case.
 */
const WINDOW_MS = 5 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 15;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs?: number;
}

export function checkRateLimit(key: string): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true };
  }

  if (bucket.count >= MAX_REQUESTS_PER_WINDOW) {
    return { allowed: false, retryAfterMs: bucket.resetAt - now };
  }

  bucket.count += 1;
  return { allowed: true };
}
