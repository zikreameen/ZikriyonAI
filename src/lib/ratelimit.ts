import { ApiError } from './api';

type Bucket = { hits: number[] };

const buckets = new Map<string, Bucket>();

/** Fixed-window in-memory limiter. Single-process safe; swap for Redis if you scale out. */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key) ?? { hits: [] };
  b.hits = b.hits.filter((t) => now - t < windowMs);
  if (b.hits.length >= limit) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - b.hits[0])) / 1000));
    buckets.set(key, b);
    return { allowed: false, remaining: 0, retryAfter };
  }
  b.hits.push(now);
  buckets.set(key, b);
  if (buckets.size > 20000) {
    for (const [k, v] of buckets) if (v.hits.length === 0) buckets.delete(k);
  }
  return { allowed: true, remaining: limit - b.hits.length, retryAfter: 0 };
}

export function enforceRateLimit(key: string, limit: number, windowMs: number) {
  const r = rateLimit(key, limit, windowMs);
  if (!r.allowed) {
    throw new ApiError(429, `Too many requests. Try again in ${r.retryAfter}s.`, { retryAfter: r.retryAfter });
  }
}
