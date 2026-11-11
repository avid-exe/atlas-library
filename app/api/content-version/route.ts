import { dbOn, sb } from '@/lib/db';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };

export async function GET() {
  if (!dbOn) return Response.json({ version: 'starter' }, { headers });
  try {
    // The audit is written after cache invalidation. Only an opaque revision is public.
    const r = await sb('audit_log?table_name=in.(guides,announcements)&select=id&order=created_at.desc,id.desc&limit=1', { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return Response.json({ error: 'Unavailable' }, { status: 503, headers });
    const rows = await r.json();
    return Response.json({ version: rows[0]?.id ?? 'initial' }, { headers });
  } catch {
    return Response.json({ error: 'Unavailable' }, { status: 503, headers });
  }
}
