// Best-effort local brake for low-impact routes. Security-sensitive login and
// comment attempts use shared-rate.ts instead, so limits survive instance changes.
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
