import { createHash } from 'crypto';
import { dbOn, sb } from '@/lib/db';
import { ipHash } from '@/lib/guard';
import { parseSubscription, pushConfigured, sendTestPush } from '@/lib/push';
import { hit } from '@/lib/rate';

export const runtime = 'nodejs';
const bad = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (!dbOn || !pushConfigured) return bad('Notifications are not configured on the server.', 503);
  if (hit(`push-test-ip:${ipHash(req)}`, 5, 60_000)) return bad('Please wait a minute before testing again.', 429);
  const body = await req.json().catch(() => null);
  const sub = parseSubscription(body?.subscription);
  if (!sub) return bad('Turn notifications on for this device first.', 400);
  const key = createHash('sha256').update(sub.endpoint).digest('hex');
  if (hit(`push-test-device:${key}`, 2, 60_000)) return bad('Please wait a minute before testing again.', 429);
  try {
    const r = await sb(`push_subscriptions?endpoint=eq.${encodeURIComponent(sub.endpoint)}&select=p256dh,auth&limit=1`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return bad('Could not check this device. Please try again.', 503);
    const stored = (await r.json())[0];
    // Endpoint alone is not enough: require both secret subscription keys too.
    if (!stored || stored.p256dh !== sub.p256dh || stored.auth !== sub.auth) return bad('This device is not registered. Turn notifications off and on, then try again.', 403);
    await sendTestPush(sub);
    return Response.json({ ok: true });
  } catch (error) {
    const status = (error as { statusCode?: number })?.statusCode;
    if (status === 404 || status === 410) return bad('This subscription expired. Turn notifications off and on, then try again.', 410);
    return bad('The push service could not accept the test. Please try again.', 502);
  }
}
