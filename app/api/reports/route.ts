import { dbOn, getGuides, sb } from '@/lib/db';
import { hasContact, ipHash } from '@/lib/guard';
import { verifyGate, withPass } from '@/lib/verify-gate';

const KINDS = ['outdated', 'incorrect', 'broken_link', 'other'];
const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (!dbOn) return bad('not_configured', 503);
  const data = await req.json().catch(() => ({}));
  const ip = req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || '';
  const gate = await verifyGate(req, String(data.turnstileToken ?? ''), ip);
  if (!gate.ok) return bad('Verification failed. Please reload and try again.', 403);
  const done = (res: Response) => withPass(res, gate.cookie);
  const { slug, kind, note, website } = data;
  if (website) return done(Response.json({ ok: true })); // honeypot
  if (!KINDS.includes(kind)) return done(bad('Choose what is wrong.'));
  if (!(await getGuides()).some((g) => g.slug === slug)) return done(bad('Unknown guide.'));
  const text = String(note ?? '').trim().slice(0, 400);
  if (hasContact(text)) return done(bad('Please remove links and personal contact details.'));
  const h = ipHash(req);
  const since = encodeURIComponent(new Date(Date.now() - 10 * 60_000).toISOString());
  const recent = await sb(`reports?ip_hash=eq.${h}&created_at=gte.${since}&select=id`);
  if (recent.ok && (await recent.json()).length >= 3) return done(bad('Too many reports. Please wait a few minutes.', 429));
  const r = await sb('reports', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ guide_slug: slug, kind, note: text || null, ip_hash: h }) });
  return done(r.ok ? Response.json({ ok: true }) : bad('Could not send your report. Try again.', 500));
}
