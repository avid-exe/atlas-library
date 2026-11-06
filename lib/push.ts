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

export { isPushEndpoint, parseSubscription } from './push-validate';

// Filter for "subscribers who chose any of these departments". No departments means everyone.
function filterFor(depts: string[]): string {
  if (!depts.length) return '';
  const has = (d: string) => `departments.cs.${JSON.stringify([d])}`;
  if (depts.length === 1) return `&departments=cs.${encodeURIComponent(JSON.stringify(depts))}`;
  return `&or=${encodeURIComponent(`(${depts.map(has).join(',')})`)}`;
}

export async function countSubscribers(depts: string[]): Promise<number> {
  const r = await sb(`push_subscriptions?select=id&limit=1${filterFor(depts)}`, { headers: { Prefer: 'count=exact' } });
  if (!r.ok) return 0;
  const m = /\/(\d+)$/.exec(r.headers.get('content-range') ?? '');
  return m ? Number(m[1]) : 0;
}

export type SendResult = { targeted: number; sent: number; failed: number; pruned: number; skipped: number };
type Row = { id: string; endpoint: string; p256dh: string; auth: string };

export async function sendPush(payload: { title: string; body: string }, depts: string[]): Promise<SendResult> {
  init();
  const rows: Row[] = [];
  for (let offset = 0; offset < 20_000; offset += 1000) {
    const r = await sb(`push_subscriptions?select=id,endpoint,p256dh,auth&order=created_at&limit=1000&offset=${offset}${filterFor(depts)}`);
    if (!r.ok) break;
    const page: Row[] = await r.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }

  const message = JSON.stringify({ title: payload.title.slice(0, 80), body: payload.body.slice(0, 140), tag: 'atlas-update' });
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
