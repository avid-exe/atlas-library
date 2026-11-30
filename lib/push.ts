// Server-only Web Push helpers (VAPID keys stay on the server; only the public key reaches the browser).
import webpush from 'web-push';
import { sb } from './db';

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY ?? '';
const SUBJECT = process.env.VAPID_SUBJECT ?? '';
export const pushConfigured = !!(PUBLIC_KEY && PRIVATE_KEY && /^(mailto:|https:\/\/)/.test(SUBJECT));

let ready = false;
function init() {
  if (ready) return;
  webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
  ready = true;
}

import { filterFor, type Topic } from './push-validate';
export { isPushEndpoint, parseSubscription, cleanTopics, filterFor, TOPICS } from './push-validate';
export type { Topic } from './push-validate';

export async function countSubscribers(faculties: string[], depts: string[], topic: Topic = 'urgent'): Promise<number> {
  const r = await sb(`push_subscriptions?select=id&limit=1${filterFor(faculties, depts, topic)}`, { headers: { Prefer: 'count=exact' } });
  if (!r.ok) return 0;
  const m = /\/(\d+)$/.exec(r.headers.get('content-range') ?? '');
  return m ? Number(m[1]) : 0;
}

export type SendResult = { targeted: number; sent: number; failed: number; pruned: number; skipped: number };
type Row = { id: string; endpoint: string; p256dh: string; auth: string };

// Only the requesting device's verified subscription is passed by the test route.
export async function sendTestPush(sub: Pick<Row, 'endpoint' | 'p256dh' | 'auth'>) {
  init();
  await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify({
    title: 'Atlas Library test', body: 'Notifications are working on this device. Tap to open Settings.',
    tag: 'atlas-device-test', url: '/settings',
  }), { TTL: 300, timeout: 8000 });
}

// `url` is a path on this site that opens when the notification is tapped. Only same-site paths are accepted.
export async function sendPush(payload: { title: string; body: string; url?: string | null }, faculties: string[], depts: string[], topic: Topic = 'urgent'): Promise<SendResult> {
  init();
  const rows: Row[] = [];
  for (let offset = 0; offset < 20_000; offset += 1000) {
    const r = await sb(`push_subscriptions?select=id,endpoint,p256dh,auth&order=created_at&limit=1000&offset=${offset}${filterFor(faculties, depts, topic)}`);
    if (!r.ok) break;
    const page: Row[] = await r.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }

  const url = payload.url && /^\/guides\/[a-z0-9-]{1,100}$/.test(payload.url) ? payload.url : '/updates';
  const message = JSON.stringify({ title: payload.title.slice(0, 80), body: payload.body.slice(0, 140), tag: 'atlas-update', url });
  const dead: string[] = [];
  let sent = 0, failed = 0, skipped = 0;
  const started = Date.now();
  for (let i = 0; i < rows.length; i += 50) {
    if (Date.now() - started > 50_000) { skipped = rows.length - i; break; } // stay inside the function time limit
    const results = await Promise.allSettled(rows.slice(i, i + 50).map((s) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, { TTL: 86_400, timeout: 8000 })));
    results.forEach((res, j) => {
      if (res.status === 'fulfilled') { sent++; return; }
      const code = (res.reason as { statusCode?: number })?.statusCode;
      if (code === 404 || code === 410) dead.push(rows[i + j].id); // subscription is gone for good
      else failed++;
    });
  }
  for (let i = 0; i < dead.length; i += 100) {
    await sb(`push_subscriptions?id=in.(${dead.slice(i, i + 100).join(',')})`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  }
  return { targeted: rows.length, sent, failed: failed + dead.length, pruned: dead.length, skipped };
}
