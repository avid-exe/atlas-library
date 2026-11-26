import { dbOn, sb } from '@/lib/db';
import { hasContact, ipHash } from '@/lib/guard';
import { verifyTurnstile } from '@/lib/verify-turnstile';

// Records searches that found nothing, so admins know which guides to write next.
export async function POST(req: Request) {
  const data = await req.json().catch(() => ({}));
  const ip = req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || '';
  if (!(await verifyTurnstile(String(data.turnstileToken ?? ''), ip))) {
    return Response.json({ error: 'Verification failed. Please reload and try again.' }, { status: 403 });
  }
  if (!dbOn) return Response.json({ ok: true });
  const { q } = data;
  const text = String(q ?? '').trim().toLowerCase().slice(0, 60);
  if (text.length < 3 || hasContact(text)) return Response.json({ ok: true });
  const h = ipHash(req);
  const since = encodeURIComponent(new Date(Date.now() - 10 * 60_000).toISOString());
  const recent = await sb(`search_misses?ip_hash=eq.${h}&created_at=gte.${since}&select=id`);
  if (recent.ok && (await recent.json()).length >= 10) return Response.json({ ok: true });
  await sb('search_misses', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ q: text, ip_hash: h }) });
  return Response.json({ ok: true });
}
