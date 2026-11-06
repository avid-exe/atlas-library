// Small in-memory rate limiter. Each serverless instance keeps its own counters, so this is a best-effort
// brake, not a guarantee. Routes that can use the database (comments, reports) also check it.
type Entry = { count: number; resetAt: number };
const buckets = new Map<string, Entry>();

function sweep(now: number) {
  if (buckets.size < 500) return;
  for (const [k, v] of buckets) if (now > v.resetAt) buckets.delete(k);
}

// Counts one hit. Returns how many ms are left if the key is over the limit, otherwise 0.
export function hit(key: string, max: number, windowMs: number): number {
  const now = Date.now();
  sweep(now);
  const e = buckets.get(key);
  if (!e || now > e.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return 0;
  }
  e.count += 1;
  return e.count > max ? e.resetAt - now : 0;
}

// Read-only check, for counting only failures (e.g. failed sign-ins).
export function blockedFor(key: string, max: number): number {
  const e = buckets.get(key);
  if (!e || Date.now() > e.resetAt) return 0;
  return e.count >= max ? e.resetAt - Date.now() : 0;
}

export function fail(key: string, windowMs: number) {
  const now = Date.now();
  const e = buckets.get(key);
  if (!e || now > e.resetAt) buckets.set(key, { count: 1, resetAt: now + windowMs });
  else e.count += 1;
}

export const clear = (key: string) => void buckets.delete(key);
