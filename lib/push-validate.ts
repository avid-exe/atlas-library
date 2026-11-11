// Pure validation for push subscriptions sent by browsers (no server imports, so it can be unit tested).

// We only ever send to the push services that browsers use. Accepting any URL would let a visitor make
// our server call arbitrary addresses.
export function isPushEndpoint(raw: unknown): raw is string {
  if (typeof raw !== 'string' || raw.length > 1000) return false;
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return false;
  const h = u.hostname.toLowerCase();
  return h === 'fcm.googleapis.com'
    || h === 'push.services.mozilla.com' || h.endsWith('.push.services.mozilla.com')
    || h.endsWith('.notify.windows.com')
    || h === 'push.apple.com' || h.endsWith('.push.apple.com');
}

// What a device can choose to be notified about. Updates sent as push use "urgent".
export const TOPICS = ['urgent', 'guides'] as const;
export type Topic = (typeof TOPICS)[number];

// Older clients send no topics: they keep the original behaviour (urgent notices only).
export function cleanTopics(v: unknown): Topic[] {
  if (!Array.isArray(v)) return ['urgent'];
  return TOPICS.filter((t) => v.includes(t));
}

// The database filter that picks which devices get a notice. An audience is two id lists, and both empty means
// everyone. Otherwise a device is included when the faculty it chose is listed, or the department it chose is
// listed. Devices that chose nothing only get notices for everyone. Devices that did not choose the topic are left out.
// Ids are limited to a-z, 0-9 and hyphens before they reach this function, so they are safe inside the filter.
export function filterFor(faculties: string[], depts: string[], topic: Topic = 'urgent'): string {
  const topicFilter = `&topics=cs.${encodeURIComponent(JSON.stringify([topic]))}`;
  const parts = [
    faculties.length && `faculty_id.in.(${faculties.join(',')})`,
    depts.length && `department_id.in.(${depts.join(',')})`,
  ].filter(Boolean);
  if (!parts.length) return topicFilter;
  return `&or=${encodeURIComponent(`(${parts.join(',')})`)}${topicFilter}`;
}

export type Sub = { endpoint: string; p256dh: string; auth: string };
const B64URL = /^[A-Za-z0-9_-]+$/;

export function parseSubscription(v: unknown): Sub | null {
  const s = v as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  if (!s || !isPushEndpoint(s.endpoint)) return null;
  const p256dh = s.keys?.p256dh;
  const auth = s.keys?.auth;
  if (typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  if (!B64URL.test(p256dh) || p256dh.length < 80 || p256dh.length > 100) return null;
  if (!B64URL.test(auth) || auth.length < 16 || auth.length > 30) return null;
  return { endpoint: s.endpoint, p256dh, auth };
}
