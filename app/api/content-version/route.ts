import { dbOn, sb } from '@/lib/db';
import { liveResponse } from '@/lib/live-response';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!dbOn) return liveResponse({ version: 'starter' });
  try {
    // The audit is written after cache invalidation. Only an opaque revision is public.
    const r = await sb('audit_log?table_name=in.(guides,announcements)&select=id&order=created_at.desc,id.desc&limit=1', { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return liveResponse({ error: 'Unavailable' }, 503);
    const rows = await r.json();
    return liveResponse({ version: rows[0]?.id ?? 'initial' });
  } catch {
    return liveResponse({ error: 'Unavailable' }, 503);
  }
}
