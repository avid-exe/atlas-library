import { adminWrite } from '@/lib/admin-route';
import { sb } from '@/lib/db';

export const POST = adminWrite(async ({ req }) => {
  const bad = (error: string, status = 400) => ({ response: Response.json({ error }, { status }), audit: null });
  const input = await req.json().catch(() => null);
  const body = String(input?.body ?? '').trim();
  const parentId = input?.parent_id;
  if (body.length < 3 || body.length > 600) return bad('Write between 3 and 600 characters.');
  if (typeof parentId !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(parentId)) return bad('Invalid reply target.');
  const p = await sb(`comments?id=eq.${parentId}&select=id,guide_slug,approved`);
  if (!p.ok) return bad('Could not load the comment.', 503);
  const parent = (await p.json())[0];
  if (!parent?.approved) return bad('Approve the comment before replying.');
  const r = await sb('comments', {
    method: 'POST', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ guide_slug: parent.guide_slug, parent_id: parentId, body, is_admin: true, approved: true }),
  });
  if (!r.ok) return bad('Could not save the reply. Check that the latest supabase.sql has been run.', 500);
  const row = (await r.json())[0];
  return {
    response: Response.json({ ok: true }),
    audit: { action: 'create', table: 'comments', target: row.id, summary: `Replied as admin to a comment on ${parent.guide_slug}` },
  };
});
