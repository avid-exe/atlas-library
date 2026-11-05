import { createHash } from 'crypto';
import { getGuides } from '@/lib/db';
import { moderate } from '@/lib/moderate';

const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_KEY;
const hdr = () => ({ apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' });
const off = () => Response.json({ error: 'not_configured' }, { status: 503 });
const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function GET(req: Request) {
  if (!URL_ || !KEY) return off();
  const slug = new URL(req.url).searchParams.get('slug') ?? '';
  const r = await fetch(
    `${URL_}/rest/v1/comments?guide_slug=eq.${encodeURIComponent(slug)}&approved=eq.true&select=id,body,created_at&order=created_at.desc&limit=50`,
    { headers: hdr(), cache: 'no-store' },
  );
  return Response.json(r.ok ? await r.json() : []);
}

export async function POST(req: Request) {
  if (!URL_ || !KEY) return off();
  const { slug, body, website } = await req.json().catch(() => ({}));
  if (website) return Response.json({ ok: true }); // honeypot: bots fill this, people never see it
  if (!(await getGuides()).some((g) => g.slug === slug)) return bad('Unknown guide.');
  const text = String(body ?? '').trim();
  if (text.length < 3 || text.length > 600) return bad('Write between 3 and 600 characters.');
  if (/https?:\/\/|www\./i.test(text)) return bad('Links are not allowed in comments.');

  const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  const ip_hash = createHash('sha256').update(ip + (process.env.IP_SALT ?? '')).digest('hex');
  const since = encodeURIComponent(new Date(Date.now() - 10 * 60_000).toISOString());
  const recent = await fetch(`${URL_}/rest/v1/comments?ip_hash=eq.${ip_hash}&created_at=gte.${since}&select=id`, { headers: hdr(), cache: 'no-store' });
  if (recent.ok && (await recent.json()).length >= 3) return bad('Too many comments. Please wait a few minutes.', 429);

  const m = await moderate(text);
  if (m.verdict === 'reject') return bad("This comment can't be posted. Remove personal details, accusations or links and try again.");
  const auto = m.verdict === 'approve' && process.env.AI_AUTO_APPROVE !== 'false';
  const r = await fetch(`${URL_}/rest/v1/comments`, {
    method: 'POST',
    headers: { ...hdr(), Prefer: 'return=minimal' },
    body: JSON.stringify({ guide_slug: slug, body: text, approved: auto, ip_hash, ai_verdict: m.verdict, ai_reason: m.reason }),
  });
  if (!r.ok) return bad('Could not save your comment. Try again.', 500);
  return Response.json({ ok: true, pending: !auto });
}
