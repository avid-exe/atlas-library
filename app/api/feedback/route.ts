import { dbOn, sb } from '@/lib/db';
import { parseFeedback } from '@/lib/feedback';
import { hasContact, ipHash } from '@/lib/guard';
import { hit } from '@/lib/rate';

const bad = (error: string, status = 400) => Response.json({ error }, { status });

// General site feedback. Same safeguards as comments and reports: honeypot, rate limit per IP hash,
// 400 character cap, and no links, phone numbers or emails. Stored in `reports` with type 'general'.
export async function POST(req: Request) {
  if (!dbOn) return bad('not_configured', 503);
  const raw = await req.json().catch(() => ({}));
  if (raw && typeof raw === 'object' && (raw as { website?: unknown }).website) return Response.json({ ok: true }); // honeypot
  const parsed = parseFeedback(raw, hasContact);
  if (!parsed.ok) return bad(parsed.error);

  const h = ipHash(req);
  if (hit(`feedback:${h}`, 5, 10 * 60_000)) return bad('Too much feedback at once. Please wait a few minutes.', 429);
  const since = encodeURIComponent(new Date(Date.now() - 10 * 60_000).toISOString());
  const recent = await sb(`reports?ip_hash=eq.${h}&created_at=gte.${since}&select=id`);
  if (recent.ok && (await recent.json()).length >= 3) return bad('Too much feedback at once. Please wait a few minutes.', 429);

  const { kind, message, page } = parsed.value;
  const r = await sb('reports', {
    method: 'POST', headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ type: 'general', guide_slug: null, kind, note: message, page, ip_hash: h }),
  });
  return r.ok ? Response.json({ ok: true }) : bad('Could not send your feedback. Try again.', 500);
}
