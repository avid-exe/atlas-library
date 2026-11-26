'use client';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useChoice } from '@/lib/use-audience';
import { SW_ON, VAPID_KEY as KEY, isIos, isStandalone, readTopics, saveSubscription, subscribeDevice } from '@/lib/push-client';
import { BlockedHelp } from './NotifyPanel';
import { TurnstileWidget } from './TurnstileWidget';
import { clearTurnstileToken, getTurnstileToken, useTurnstileToken } from '@/lib/turnstile-token';

type State = 'checking' | 'unsupported' | 'ios-install' | 'dev' | 'denied' | 'off' | 'on' | 'busy';

// Topic choices are made on /settings and kept in localStorage. This switch re-sends the same choices, so
// turning it on or changing faculty or department never resets them.
export function NotifyToggle() {
  const choice = useChoice();
  const [state, setState] = useState<State>('checking');
  const [msg, setMsg] = useState('');
  const token = useTurnstileToken();
  const synced = useRef('');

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

  // Keep the stored faculty and department in step with the student's choice, so targeted notices reach the right people.
  // Save with the session's verified token, and skip duplicate saves when the widget refreshes.
  useEffect(() => {
    if (state !== 'on' || !token) return;
    const sig = JSON.stringify({ choice, topics: readTopics() });
    if (synced.current === sig) return;
    synced.current = sig;
    current().then(async (sub) => {
      if (!sub) return;
      const r = await saveSubscription(sub, readTopics(), choice, getTurnstileToken());
      if (!r.ok) { synced.current = ''; if (r.status === 403) clearTurnstileToken(); }
    }).catch(() => { synced.current = ''; clearTurnstileToken(); });
  }, [state, choice, token, current]);

  if (!KEY) return null;

  async function turnOn() {
    setMsg(''); setState('busy');
    try {
      // only ever asked after the student presses the switch
      const result = await subscribeDevice(readTopics(), choice, getTurnstileToken());
      if (result === 'granted') synced.current = JSON.stringify({ choice, topics: readTopics() });
      setState(result === 'granted' ? 'on' : result === 'denied' ? 'denied' : 'off');
    } catch {
      setState('off');
      setMsg('Could not turn on notifications. Please try again.');
      clearTurnstileToken();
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
      synced.current = '';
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
    denied: '',
    unsupported: 'This browser does not support notifications.',
    dev: 'Notifications work in the deployed app only.',
    'ios-install': 'On iPhone, notifications only work after you add Atlas Library to your home screen (iOS 16.4 or later). Tap Share, then Add to Home Screen, and open Atlas Library from there.',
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
              If you chose a faculty or department, it is shared so we can send you notices for it. Turn this off at any time.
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
      <TurnstileWidget action="push_subscribe" />
      <p role="status" className="mt-3 min-h-5 text-sm text-muted-foreground">
        {msg || note[state]}
        {state === 'ios-install' && <> <Link href="/install" className="text-link underline underline-offset-4 hover:no-underline">How to install</Link>.</>}
        {state !== 'denied' && state !== 'checking' && <> <Link href="/settings" className="text-link underline underline-offset-4 hover:no-underline">More notification settings</Link>.</>}
      </p>
      {state === 'denied' && <BlockedHelp />}
    </section>
  );
}
