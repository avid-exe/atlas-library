import { dbOn, getGuides, sb } from '@/lib/db';
import { hasContact, ipHash } from '@/lib/guard';

const KINDS = ['outdated', 'incorrect', 'broken_link', 'other'];
const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (!dbOn) return bad('not_configured', 503);
  const { slug, kind, note, website } = await req.json().catch(() => ({}));
  if (website) return Response.json({ ok: true }); // honeypot
  if (!KINDS.includes(kind)) return bad('Choose what is wrong.');
  if (!(await getGuides()).some((g) => g.slug === slug)) return bad('Unknown guide.');
  const text = String(note ?? '').trim().slice(0, 400);
  if (hasContact(text)) return bad('Please remove links and personal contact details.');
  const h = ipHash(req);
  const since = encodeURIComponent(new Date(Date.now() - 10 * 60_000).toISOString());
  const recent = await sb(`reports?ip_hash=eq.${h}&created_at=gte.${since}&select=id`);
  if (recent.ok && (await recent.json()).length >= 3) return bad('Too many reports. Please wait a few minutes.', 429);
  const r = await sb('reports', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ guide_slug: slug, kind, note: text || null, ip_hash: h }) });
  return r.ok ? Response.json({ ok: true }) : bad('Could not send your report. Try again.', 500);
}
