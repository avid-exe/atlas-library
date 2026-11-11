import { sb } from './db';
import { pushConfigured, sendPush } from './push';

export async function alertNewGuide(guide: { slug: string; title: string; summary: string }) {
  if (!pushConfigured) return;
  // Claim once before sending so overlapping saves/jobs cannot duplicate the launch alert.
  const claim = await sb(`guides?slug=eq.${encodeURIComponent(guide.slug)}&published=eq.true&launch_alert_at=is.null&select=slug`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ launch_alert_at: new Date().toISOString() }),
  });
  if (!claim.ok) throw new Error('Could not claim guide alert. Run the latest database migration.');
  if (!(await claim.json()).length) return;
  return sendPush({ title: guide.title, body: guide.summary, url: `/guides/${guide.slug}` }, [], [], 'guides');
}
