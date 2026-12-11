import { ipHash } from '@/lib/guard';
import { getGuides } from '@/lib/db';
import { moderate } from '@/lib/moderate';
import { visibleComments } from '@/lib/comments';
import { liveResponse } from '@/lib/live-response';
import { verifyGate, withPass } from '@/lib/verify-gate';
import { consumeLimits, limitResponse, positiveLimit } from '@/lib/shared-rate';

const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_KEY;
const hdr = () => ({ apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' });
const off = () => Response.json({ error: 'not_configured' }, { status: 503 });
const bad = (error: string, status = 400) => Response.json({ error }, { status });
const LIMIT = positiveLimit(process.env.COMMENT_LIMIT, 10);
const WINDOW_MIN = positiveLimit(process.env.COMMENT_WINDOW_MINUTES, 10, 1440);
const GLOBAL_LIMIT = positiveLimit(process.env.COMMENT_GLOBAL_LIMIT, 300);
export async function GET(req: Request) {
  if (!URL_ || !KEY) return liveResponse({ error: 'not_configured' }, 503);
  const slug = new URL(req.url).searchParams.get('slug') ?? '';
  if (!slug || slug.length > 200) return liveResponse({ error: 'Invalid guide.' }, 400);
  try {
    const r = await fetch(
      `${URL_}/rest/v1/comments?guide_slug=eq.${encodeURIComponent(slug)}&approved=eq.true&select=id,body,created_at,parent_id,is_admin&order=created_at.asc&limit=1000`,
      { headers: hdr(), cache: 'no-store', signal: AbortSignal.timeout(5000) },
    );
    if (!r.ok) return liveResponse({ error: 'Could not load comments. Please try again.' }, 503);
    const rows = await r.json() as { id: string; parent_id: string | null }[];
    return liveResponse(visibleComments(rows));
  } catch {
    return liveResponse({ error: 'Could not load comments. Please try again.' }, 503);
  }
}

export async function POST(req: Request) {
  if (!URL_ || !KEY) return off();
  const data = (await req.json().catch(() => null)) ?? {};
  const ip = req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || '';
  const gate = await verifyGate(req, String(data.turnstileToken ?? ''), ip);
  if (!gate.ok) return bad('Verification failed. Please reload and try again.', 403);
  const done = (res: Response) => withPass(res, gate.cookie);
  const { slug, body, website, parent_id } = data;
  if (website) return done(Response.json({ ok: true })); // honeypot: bots fill this, people never see it
  if (!(await getGuides()).some((g) => g.slug === slug)) return done(bad('Unknown guide.'));
  const text = String(body ?? '').trim();
  if (text.length < 3 || text.length > 600) return done(bad('Write between 3 and 600 characters.'));
  if (/https?:\/\/|www\./i.test(text)) return done(bad('Links are not allowed in comments.'));
  if (parent_id != null) {
    if (typeof parent_id !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(parent_id)) return done(bad('Invalid reply target.'));
    const parent = await fetch(`${URL_}/rest/v1/comments?id=eq.${parent_id}&guide_slug=eq.${encodeURIComponent(slug)}&approved=eq.true&select=id`, { headers: hdr(), cache: 'no-store' });
    if (!parent.ok || !(await parent.json()).length) return done(bad('This comment is no longer available for replies.'));
  }

  const ip_hash = ipHash(req);
  // Reserve before moderation, including rejected comments and provider/save failures.
  const limited = limitResponse(await consumeLimits([
    { key: `comment:ip:${ip_hash}`, limit: LIMIT, windowSeconds: WINDOW_MIN * 60 },
    { key: 'comment:global', limit: GLOBAL_LIMIT, windowSeconds: 3600 },
  ]));
  if (limited) return done(limited);
  const m = await moderate(text);
  if (m.verdict === 'reject') return done(bad("This comment can't be posted. Remove personal details, accusations or links and try again."));
  const auto = m.verdict === 'approve' && process.env.AI_AUTO_APPROVE !== 'false';
  const r = await fetch(`${URL_}/rest/v1/comments`, {
    method: 'POST',
    headers: { ...hdr(), Prefer: 'return=minimal' },
    body: JSON.stringify({ guide_slug: slug, body: text, parent_id: parent_id ?? null, is_admin: false, approved: auto, ip_hash, ai_verdict: m.verdict, ai_reason: m.reason }),
  });
  if (!r.ok) return done(bad('Could not save your comment. Try again.', 500));
  return done(Response.json({ ok: true, pending: !auto }));
}
