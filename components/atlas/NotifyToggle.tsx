'use client';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { useDepartment } from '@/lib/use-department';

// Only the PUBLIC key is used here. The private key never leaves the server.
const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? '';
const SW_ON = process.env.NODE_ENV === 'production'; // the service worker is only registered in production

type State = 'checking' | 'unsupported' | 'ios-install' | 'dev' | 'denied' | 'off' | 'on' | 'busy';

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function keyBytes(b64url: string) {
  const raw = atob((b64url + '='.repeat((4 - (b64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function send(sub: PushSubscription, dept: string) {
  return fetch('/api/push/subscribe', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON(), departments: dept ? [dept] : [] }),
  });
}

export function NotifyToggle() {
  const dept = useDepartment();
  const [state, setState] = useState<State>('checking');
  const [msg, setMsg] = useState('');

  const current = useCallback(async () => (await navigator.serviceWorker.ready).pushManager.getSubscription(), []);

  useEffect(() => {
    if (!KEY) return;
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
      setState(isIos() && !isStandalone() ? 'ios-install' : 'unsupported');
      return;
    }
    if (!SW_ON) return setState('dev');
    if (Notification.permission === 'denied') return setState('denied');
    current().then((sub) => setState(sub && Notification.permission === 'granted' ? 'on' : 'off')).catch(() => setState('off'));
  }, [current]);

  // Keep the stored department in step with the student's choice, so targeted notices reach the right people.
  useEffect(() => {
    if (state !== 'on') return;
    current().then((sub) => sub && send(sub, dept)).catch(() => {});
  }, [state, dept, current]);

  if (!KEY) return null;

  async function turnOn() {
    setMsg(''); setState('busy');
    try {
      const perm = await Notification.requestPermission(); // only ever asked after the student presses the switch
      if (perm !== 'granted') { setState(perm === 'denied' ? 'denied' : 'off'); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY) }));
      const r = await send(sub, dept);
      if (!r.ok) { await sub.unsubscribe().catch(() => {}); throw new Error('save'); }
      setState('on');
    } catch {
      setState('off');
      setMsg('Could not turn on notifications. Please try again.');
    }
  }

  async function turnOff() {
    setMsg(''); setState('busy');
    try {
      const sub = await current();
      if (sub) {
        await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setState('off');
    } catch {
      setState('on');
      setMsg('Could not turn off notifications. Please try again.');
    }
  }

  const on = state === 'on' || state === 'busy' ? state === 'on' : false;
  const usable = state === 'on' || state === 'off';
  const note: Record<State, string> = {
    checking: '',
    busy: 'Working…',
    on: 'Notifications are on for this device.',
    off: '',
    denied: 'Notifications are blocked for this site. Allow them in your browser settings, then come back and turn this on.',
    unsupported: 'This browser does not support notifications.',
    dev: 'Notifications work in the deployed app only.',
    'ios-install': 'On iPhone, notifications only work after you add Atlas to your home screen (iOS 16.4 or later). Tap Share, then Add to Home Screen, and open Atlas from there.',
  };

  return (
    <section id="notifications" aria-labelledby="notify-title" className="mb-6 rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Bell className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <div>
            <h2 id="notify-title" className="font-semibold">Notify me about urgent notices</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We send a short alert only for urgent notices from the university. We do not collect your name, email or phone number.
              If you chose a department, it is shared so we can send you notices for it. Turn this off at any time.
            </p>
          </div>
        </div>
        <button
          type="button" role="switch" aria-checked={on} aria-labelledby="notify-title" disabled={!usable}
          onClick={on ? turnOff : turnOn}
          className={cn(
            'relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-border transition-colors disabled:cursor-not-allowed disabled:opacity-50',
            on ? 'bg-primary' : 'bg-muted',
          )}
        >
          <span aria-hidden="true" className={cn('inline-block size-4 rounded-full transition-transform', on ? 'translate-x-6 bg-primary-foreground' : 'translate-x-1 bg-muted-foreground')} />
        </button>
      </div>
      <p role="status" className="mt-3 min-h-5 text-sm text-muted-foreground">
        {msg || note[state]}
        {state === 'ios-install' && <> <Link href="/install" className="text-link underline underline-offset-4 hover:no-underline">How to install</Link>.</>}
      </p>
    </section>
  );
}
