// Browser-side helpers shared by the notification switch, the Notifications page and the soft prompt.
// Only the PUBLIC key is used here. The private key never leaves the server.
import type { Choice } from './audience';

export const VAPID_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
export const SW_ON = process.env.NODE_ENV === 'production'; // the service worker is only registered in production
export const TOPIC_KEY = 'atlas-topics';

export type Topics = { urgent: boolean; guides: boolean };

export const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function keyBytes(b64url: string) {
  const raw = atob((b64url + '='.repeat((4 - (b64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export const readTopics = (): Topics => {
  try {
    const t = JSON.parse(localStorage.getItem(TOPIC_KEY) ?? 'null');
    if (t && typeof t === 'object') return { urgent: t.urgent !== false, guides: t.guides === true };
  } catch {}
  return { urgent: true, guides: false };
};
export const writeTopics = (t: Topics) => { try { localStorage.setItem(TOPIC_KEY, JSON.stringify(t)); } catch {} };
export const topicList = (t: Topics) => (['urgent', 'guides'] as const).filter((k) => t[k]);

// Send the device's push address with its topic choices only.
export function saveSubscription(sub: PushSubscription, topics: Topics, choice: Choice, turnstileToken = '') {
  return fetch('/api/push/subscribe', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON(), topics: topicList(topics), turnstileToken }),
  });
}

// Asks the browser for permission (call this only after the student pressed a button), then subscribes this device.
export async function subscribeDevice(topics: Topics, choice: Choice, turnstileToken = ''): Promise<'granted' | 'denied' | 'dismissed'> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'dismissed';
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_KEY) }));
  const r = await saveSubscription(sub, topics, choice, turnstileToken);
  if (!r.ok) { await sub.unsubscribe().catch(() => {}); throw new Error('save'); }
  return 'granted';
}
