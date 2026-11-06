import { adminRead, adminWrite } from '@/lib/admin-route';
import { cleanDepartmentIds } from '@/lib/department';
import { sb } from '@/lib/db';
import { countSubscribers, pushConfigured, sendPush } from '@/lib/push';

export const runtime = 'nodejs';
export const maxDuration = 60; // sending to many devices can take a while

const no = (error: string, status: number) => ({ response: Response.json({ error }, { status }), audit: null });

// How many devices would receive a notice for these departments (none selected = everyone).
export const GET = adminRead(async ({ req }) => {
  const depts = cleanDepartmentIds((new URL(req.url).searchParams.get('departments') ?? '').split(',').filter(Boolean));
  return Response.json({ configured: pushConfigured, count: pushConfigured ? await countSubscribers(depts) : 0 });
});

// Sends a saved update as a push notification. Title, text and audience always come from the saved update,
// never from the request, so the preview the admin confirmed is what students get.
export const POST = adminWrite(async ({ req }) => {
  if (!pushConfigured) return no('Push notifications are not set up. See SETUP.md.', 503);
  const { id } = await req.json().catch(() => ({}));
  if (typeof id !== 'string' || !id) return no('Missing update id.', 400);
  const a = await sb(`announcements?id=eq.${encodeURIComponent(id)}&select=id,title,body,active,departments`);
  const ann = a.ok ? (await a.json())[0] : null;
  if (!ann) return no('Update not found.', 404);
  if (!ann.active) return no('Turn on "Show on Updates page" before sending this as a notification.', 400);

  // Brake against accidental storms: at most 10 sends per hour across all editors.
  const since = encodeURIComponent(new Date(Date.now() - 3_600_000).toISOString());
  const recent = await sb(`audit_log?table_name=eq.push&created_at=gte.${since}&select=id`);
  if (recent.ok && (await recent.json()).length >= 10) return no('Too many notifications sent in the last hour. Please wait.', 429);

  const depts = cleanDepartmentIds(ann.departments);
  const res = await sendPush({ title: ann.title, body: ann.body }, depts);
  const where = depts.length ? `${depts.length} department${depts.length === 1 ? '' : 's'}` : 'everyone';
  const extra = [res.pruned && `${res.pruned} expired removed`, res.failed - res.pruned > 0 && `${res.failed - res.pruned} failed`, res.skipped && `${res.skipped} not attempted`].filter(Boolean).join(', ');
  return {
    response: Response.json({ ok: true, ...res }),
    audit: { action: 'create', table: 'push', target: ann.id, summary: `Sent push notice "${ann.title}" to ${res.sent} of ${res.targeted} devices (${where})${extra ? `; ${extra}` : ''}` },
  };
});
