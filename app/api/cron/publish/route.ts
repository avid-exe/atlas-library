import { timingSafeEqual } from 'crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { sb } from '@/lib/db';
import { writeAudit } from '@/lib/admin-route';
import { alertNewGuide } from '@/lib/guide-alert';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  const now = encodeURIComponent(new Date().toISOString());
  let published = 0;
  for (const table of ['guides', 'announcements']) {
    const flag = table === 'guides' ? 'published' : 'active';
    const r = await sb(`${table}?${flag}=eq.false&publish_at=lte.${now}&select=*`, {
      method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ [flag]: true, publish_at: null }),
    });
    if (!r.ok) return Response.json({ error: 'Scheduled publishing failed. Check database migration.', published }, { status: 503 });
    const rows = await r.json();
    if (!rows.length) continue;
    revalidateTag(table === 'guides' ? 'guides' : 'updates');
    revalidatePath('/', 'layout');
    for (const row of rows) {
      published++;
      await writeAudit('scheduler', [{ action: 'update', table, target: row.slug ?? row.id, summary: `Published scheduled item: ${row.title}` }]);
      if (table === 'guides') { try { await alertNewGuide(row); } catch { console.error('Scheduled guide alert failed'); } }
    }
  }
  return Response.json({ ok: true, published });
}
