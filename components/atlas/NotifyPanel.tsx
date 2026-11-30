'use client';
import Link from 'next/link';
import { Bell, BellOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useChoice } from '@/lib/use-audience';
import { SW_ON, VAPID_KEY as KEY, isIos, isStandalone, readTopics, saveSubscription, subscribeDevice, writeTopics, type Topics } from '@/lib/push-client';
import { NeutralBadge, StatusBadge } from './StatusBadge';
import { TurnstileWidget } from './TurnstileWidget';
import { clearTurnstileToken, getTurnstileToken, useTurnstileToken } from '@/lib/turnstile-token';

type State = 'checking' | 'unsupported' | 'ios-install' | 'dev' | 'blocked' | 'off' | 'on' | 'busy' | 'not-set-up';

const STATUS_TEXT: Record<State, string> = {
  checking: 'Checking…', busy: 'Working…', on: 'On', off: 'Off', blocked: 'Blocked',
  unsupported: 'Not supported', dev: 'Not available here', 'ios-install': 'Needs install', 'not-set-up': 'Not set up',
};

// Steps for a browser that has blocked notifications. Shown instead of any link, because a page cannot
// open browser settings for the student.
export function BlockedHelp() {
  const box = 'rounded-lg border border-border bg-background p-4';
  return (
    <div className="mt-4 space-y-3 text-sm" id="blocked-help">
      <p className="font-medium">Notifications are blocked for this site. Allow them in your browser, then come back to this page.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <section className={box} aria-labelledby="bh-chrome">
          <h3 id="bh-chrome" className="font-medium">Chrome (computer)</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Click the icon at the left of the address bar.</li>
            <li>Open Site settings.</li>
            <li>Set Notifications to Allow.</li>
            <li>Reload this page.</li>
          </ol>
        </section>
        <section className={box} aria-labelledby="bh-safari">
          <h3 id="bh-safari" className="font-medium">Safari on iPhone</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Add Atlas Library to your home screen and open it from there.</li>
            <li>Open the iPhone Settings app, then Notifications.</li>
            <li>Choose Atlas Library and turn on Allow Notifications.</li>
            <li>Open Atlas Library again.</li>
          </ol>
        </section>
        <section className={box} aria-labelledby="bh-android">
          <h3 id="bh-android" className="font-medium">Android</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Open the browser menu, then Settings.</li>
            <li>Tap Site settings, then Notifications.</li>
            <li>Find this site and set it to Allow.</li>
            <li>Also check Settings, Apps, your browser, Notifications.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}

function Switch({ checked, onChange, disabled, labelledBy, describedBy }: { checked: boolean; onChange: () => void; disabled?: boolean; labelledBy: string; describedBy?: string }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-labelledby={labelledBy} aria-describedby={describedBy} disabled={disabled} onClick={onChange}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-border transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-muted',
      )}
    >
      <span aria-hidden="true" className={cn('inline-block size-4 rounded-full transition-transform', checked ? 'translate-x-6 bg-primary-foreground' : 'translate-x-1 bg-muted-foreground')} />
    </button>
  );
}

export function NotifyPanel() {
  const choice = useChoice();
  const [state, setState] = useState<State>('checking');
  const [topics, setTopics] = useState<Topics>({ urgent: true, guides: false });
  const [msg, setMsg] = useState('');
  const [testing, setTesting] = useState(false);
  const token = useTurnstileToken();
  const synced = useRef('');

  const current = useCallback(async () => (await navigator.serviceWorker.ready).pushManager.getSubscription(), []);

  useEffect(() => {
    setTopics(readTopics());
    if (!KEY) return setState('not-set-up');
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
      setState(isIos() && !isStandalone() ? 'ios-install' : 'unsupported');
      return;
    }
    if (!SW_ON) return setState('dev');
    if (Notification.permission === 'denied') return setState('blocked');
    current().then((sub) => setState(sub && Notification.permission === 'granted' ? 'on' : 'off')).catch(() => setState('off'));
  }, [current]);

  // Keep the stored topics in step with the student's choices. The session's verified token is reused,
  // and the signature guard stops a widget refresh from re-saving the same choices.
  useEffect(() => {
    if (state !== 'on' || !token) return;
    const sig = JSON.stringify({ choice, topics });
    if (synced.current === sig) return;
    synced.current = sig;
    current().then(async (sub) => {
      if (!sub) return;
      const r = await saveSubscription(sub, topics, choice, getTurnstileToken());
      if (!r.ok) { synced.current = ''; if (r.status === 403) clearTurnstileToken(); }
    }).catch(() => { synced.current = ''; clearTurnstileToken(); });
  }, [state, choice, topics, token, current]);

  async function turnOn() {
    setMsg(''); setState('busy');
    try {
      // only ever asked after the student presses the switch
      const result = await subscribeDevice(topics, choice, getTurnstileToken());
      if (result === 'granted') synced.current = JSON.stringify({ choice, topics });
      setState(result === 'granted' ? 'on' : result === 'denied' ? 'blocked' : 'off');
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

  function toggleTopic(k: keyof Topics) {
    const next = { ...topics, [k]: !topics[k] };
    setTopics(next);
    writeTopics(next);
  }

  async function testNotification() {
    setTesting(true); setMsg('');
    try {
      const sub = await current();
      if (!sub) { setState('off'); setMsg('Turn notifications on first.'); return; }
      const r = await fetch('/api/push/test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON() }), signal: AbortSignal.timeout(15000),
      });
      const data = await r.json();
      setMsg(r.ok ? 'Test accepted by the push service. Check your notification tray, then tap it to return here.' : data.error || 'Could not send the test.');
    } catch { setMsg('Could not send the test. Check your connection and try again.'); }
    finally { setTesting(false); }
  }

  const on = state === 'on';
  const usable = state === 'on' || state === 'off';
  const note: Partial<Record<State, string>> = {
    unsupported: 'This browser does not support notifications. You can still read Updates any time.',
    dev: 'Notifications work in the deployed app only.',
    'not-set-up': 'Notifications are not set up on this site yet.',
    'ios-install': 'On iPhone, notifications only work after you add Atlas Library to your home screen (iOS 16.4 or later). Tap Share, then Add to Home Screen, and open Atlas Library from there.',
  };
  const badge = state === 'on' ? <StatusBadge status="verified" className="[&>svg]:hidden" /> : null;

  return (
    <div className="space-y-6">
      <section aria-labelledby="np-status" className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {state === 'blocked' ? <BellOff className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" /> : <Bell className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
            <div>
              <h2 id="np-status" className="font-semibold">Notifications on this device</h2>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                Status:
                {badge ?? <NeutralBadge>{STATUS_TEXT[state]}</NeutralBadge>}
              </p>
            </div>
          </div>
          {state !== 'blocked' && <Switch checked={on} onChange={on ? turnOff : turnOn} disabled={!usable} labelledBy="np-status" describedBy="np-note" />}
        </div>
        <p id="np-note" role="status" aria-live="polite" className="mt-3 min-h-5 text-sm text-muted-foreground">
          {msg || note[state] || (state === 'on' ? 'You will get the alerts you choose below.' : state === 'off' ? 'Turn the switch on to ask your browser for permission.' : '')}
          {state === 'ios-install' && <> <Link href="/install" className="text-link underline underline-offset-4 hover:no-underline">How to install</Link>.</>}
        </p>
        <TurnstileWidget action="push_subscribe" />
        {on && <Button size="sm" variant="secondary" className="mt-3" disabled={testing} onClick={testNotification}>{testing ? 'Sending test…' : 'Send test notification'}</Button>}
        {state === 'blocked' && <BlockedHelp />}
      </section>

      <section aria-labelledby="np-topics" className="rounded-xl border border-border bg-card p-5">
        <h2 id="np-topics" className="font-semibold">What to notify me about</h2>
        <p className="mt-1 text-sm text-muted-foreground">Your choices are saved on this device and shared with the server only while notifications are on.</p>
        <ul className="mt-4 divide-y divide-border">
          <li className="flex items-center justify-between gap-4 py-3">
            <div><p id="t-urgent" className="font-medium">Urgent notices</p><p id="t-urgent-d" className="text-sm text-muted-foreground">Short alerts when an urgent notice is posted.</p></div>
            <Switch checked={topics.urgent} onChange={() => toggleTopic('urgent')} labelledBy="t-urgent" describedBy="t-urgent-d" />
          </li>
          <li className="flex items-center justify-between gap-4 py-3">
            <div><p id="t-guides" className="font-medium">New guides</p><p id="t-guides-d" className="text-sm text-muted-foreground">An alert when a new guide is published.</p></div>
            <Switch checked={topics.guides} onChange={() => toggleTopic('guides')} labelledBy="t-guides" describedBy="t-guides-d" />
          </li>
        </ul>
      </section>

      <section aria-labelledby="np-privacy" className="rounded-xl border border-border bg-card p-5">
        <h2 id="np-privacy" className="font-semibold">Privacy</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          We do not collect your name, email address or phone number. Turning notifications on stores your device&apos;s push address, your topic choices. Turn them off here at any time and that data is deleted. See the <Link href="/privacy" className="text-link underline underline-offset-4 hover:no-underline">Privacy Policy</Link>.
        </p>
      </section>
    </div>
  );
}
