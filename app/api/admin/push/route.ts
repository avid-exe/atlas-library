import { adminRead, adminWrite } from '@/lib/admin-route';
import { getGuides, sb } from '@/lib/db';
import { countSubscribers, pushConfigured, sendPush } from '@/lib/push';
import { cleanGuideSlugs, notificationPath } from '@/lib/recommend';

export const runtime = 'nodejs';
export const maxDuration = 60; // sending to many devices can take a while

const no = (error: string, status: number) => ({ response: Response.json({ error }, { status }), audit: null });

// How many devices would receive a notice for this audience (nothing selected = everyone).
export const GET = adminRead(async ({ req }) => {
  return Response.json({ configured: pushConfigured, count: pushConfigured ? await countSubscribers([], []) : 0 });
});

// Sends a saved update as a push notification. Title, text and audience always come from the saved update,
// never from the request, so the preview the admin confirmed is what students get.
export const POST = adminWrite(async ({ req }) => {
  if (!pushConfigured) return no('Push notifications are not set up. See docs/SETUP.md.', 503);
  const { id } = await req.json().catch(() => ({}));
  if (typeof id !== 'string' || !id) return no('Missing update id.', 400);
  const a = await sb(`announcements?id=eq.${encodeURIComponent(id)}&select=id,title,body,active,recommended_guides`);
  const ann = a.ok ? (await a.json())[0] : null;
  if (!ann) return no('Update not found.', 404);
  if (!ann.active) return no('Turn on "Show on Updates page" before sending this as a notification.', 400);

  // Brake against accidental storms: at most 10 sends per hour across all editors.
  const since = encodeURIComponent(new Date(Date.now() - 3_600_000).toISOString());
  const recent = await sb(`audit_log?table_name=eq.push&created_at=gte.${since}&select=id`);
  if (recent.ok && (await recent.json()).length >= 10) return no('Too many notifications sent in the last hour. Please wait.', 429);

  const faculties: string[] = [];
  const depts: string[] = [];
  // Exactly one recommended guide that is still published: tapping the notification opens it. Otherwise /updates.
  const slugs = cleanGuideSlugs(ann.recommended_guides);
  const published = slugs.length === 1 ? (await getGuides()).map((g) => g.slug) : [];
  const path = notificationPath(slugs, published);
  const res = await sendPush({ title: ann.title, body: ann.body, url: path }, faculties, depts);
  const where = [
    faculties.length && `${faculties.length} ${faculties.length === 1 ? 'faculty' : 'faculties'}`,
    depts.length && `${depts.length} ${depts.length === 1 ? 'department' : 'departments'}`,
  ].filter(Boolean).join(' and ') || 'everyone';
  const extra = [res.pruned && `${res.pruned} expired removed`, res.failed - res.pruned > 0 && `${res.failed - res.pruned} failed`, res.skipped && `${res.skipped} not attempted`].filter(Boolean).join(', ');
  return {
    response: Response.json({ ok: true, ...res }),
    audit: { action: 'create', table: 'push', target: ann.id, summary: `Sent push notice "${ann.title}" to ${res.sent} of ${res.targeted} devices (${where})${path ? `, opens ${path}` : ''}${extra ? `; ${extra}` : ''}` },
  };
});
