import { sb } from './db';

export type RateRule = { key: string; limit: number; windowSeconds: number };

// Each reservation is atomic in Postgres, shared by every server instance.
// Earlier reservations stay consumed if a later rule blocks: never refund attempts.
// null means unavailable; callers must fail closed before doing protected work.
export async function consumeLimits(rules: RateRule[]): Promise<number | null> {
  try {
    for (const rule of rules) {
      const r = await sb('rpc/consume_rate_limit', {
        method: 'POST', signal: AbortSignal.timeout(5000),
        body: JSON.stringify({ p_key: rule.key, p_limit: rule.limit, p_window_seconds: rule.windowSeconds }),
      });
      if (!r.ok) return null;
      const wait: unknown = await r.json();
      if (typeof wait !== 'number' || !Number.isInteger(wait) || wait < 0 || wait > 86400) return null;
      if (wait > 0) return wait;
    }
    return 0;
  } catch {
    return null;
  }
}

export function limitResponse(wait: number | null): Response | null {
  if (wait === null) return Response.json({ error: 'Unable to check the request limit. Please try again shortly.' }, { status: 503 });
  if (wait > 0) return Response.json({ error: 'Too many attempts. Please wait a few minutes and try again.' }, { status: 429, headers: { 'Retry-After': String(wait) } });
  return null;
}

export function positiveLimit(value: string | undefined, fallback: number, max = 100000): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= max ? n : fallback;
}
