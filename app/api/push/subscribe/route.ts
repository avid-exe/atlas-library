import { dbOn, sb } from '@/lib/db';
import { ipHash } from '@/lib/guard';
import { cleanTopics, isPushEndpoint, parseSubscription, pushConfigured } from '@/lib/push';
import { hit } from '@/lib/rate';
import { verifyGate, withPass } from '@/lib/verify-gate';

export const runtime = 'nodejs';
const bad = (error: string, status = 400) => Response.json({ error }, { status });
const enc = encodeURIComponent;

// Store the push endpoint, keys, topics and a hashed IP for rate limiting.
export async function POST(req: Request) {
  if (!dbOn || !pushConfigured) return bad('Notifications are not set up.', 503);
  const h = ipHash(req);
  if (hit(`push:${h}`, 20, 10 * 60_000)) return bad('Too many requests. Please wait a few minutes.', 429);

  const body = await req.json().catch(() => ({}));
  const ip = req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || '';
  const gate = await verifyGate(req, String(body.turnstileToken ?? ''), ip);
  if (!gate.ok) return bad('Verification failed. Please reload and try again.', 403);
  const done = (res: Response) => withPass(res, gate.cookie);
  const sub = parseSubscription(body.subscription);
  if (!sub) return done(bad('Invalid subscription.'));

  const found = await sb(`push_subscriptions?endpoint=eq.${enc(sub.endpoint)}&select=id`);
  const isNew = !found.ok || !(await found.json()).length;
  if (isNew) {
    const since = enc(new Date(Date.now() - 10 * 60_000).toISOString());
    const recent = await sb(`push_subscriptions?ip_hash=eq.${h}&created_at=gte.${since}&select=id`);
    if (recent.ok && (await recent.json()).length >= 10) return done(bad('Too many requests. Please wait a few minutes.', 429));
  }

  const r = await sb('push_subscriptions?on_conflict=endpoint', {
    method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth, topics: cleanTopics(body.topics), ip_hash: h }),
  });
  return done(r.ok ? Response.json({ ok: true }) : bad('Could not save your subscription. Try again.', 500));
}

export async function DELETE(req: Request) {
  if (!dbOn) return bad('Notifications are not set up.', 503);
  if (hit(`push:${ipHash(req)}`, 20, 10 * 60_000)) return bad('Too many requests. Please wait a few minutes.', 429);
  const { endpoint } = await req.json().catch(() => ({}));
  if (!isPushEndpoint(endpoint)) return bad('Invalid subscription.');
  const r = await sb(`push_subscriptions?endpoint=eq.${enc(endpoint)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  return r.ok ? Response.json({ ok: true }) : bad('Could not unsubscribe. Try again.', 500);
}
