'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SW_ON, VAPID_KEY, isIos, isStandalone, readTopics, saveSubscription, subscribeDevice, writeTopics, type Topics } from '@/lib/push-client';
import { ENGAGE_MS, PROMPT_KEY, VIEWS_KEY, canAsk, engaged, parseStored, skipPath, type PromptChoice } from '@/lib/push-prompt';
import { getChoice } from '@/lib/use-audience';
import { TurnstileWidget } from './TurnstileWidget';
import { clearTurnstileToken, getTurnstileToken } from '@/lib/turnstile-token';

type Step = 'closed' | 'ask' | 'ios' | 'working' | 'topics' | 'blocked' | 'error';

// Should this device be asked at all? Checked only after the student has shown real engagement.
function kindOfPrompt(): 'ask' | 'ios' | null {
  if (!VAPID_KEY || !SW_ON || !navigator.onLine) return null;
  let stored = null;
  try { stored = parseStored(localStorage.getItem(PROMPT_KEY)); } catch {}
  if (!canAsk(stored, Date.now())) return null;
  if (isIos() && !isStandalone()) return 'ios'; // iPhone only supports push after Add to Home Screen
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return null;
  return Notification.permission === 'default' ? 'ask' : null;
}

const remember = (choice: PromptChoice) => { try { localStorage.setItem(PROMPT_KEY, JSON.stringify({ choice, at: Date.now() })); } catch {} };

// A friendly question that comes BEFORE the browser's own permission dialog. The browser dialog is only opened when
// the student presses "Yes, notify me". The card is not modal: it has no backdrop, does not trap focus and sits in the
// bottom-left corner with a free gutter on the right, so it never covers a floating button or the offline banner.
export function PushPrompt() {
  const path = usePathname();
  const [step, setStep] = useState<Step>('closed');
  const [topics, setTopics] = useState<Topics>({ urgent: true, guides: false });
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const asked = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  // Count page views. The second one counts as engagement.
  useEffect(() => {
    try {
      const n = (Number(localStorage.getItem(VIEWS_KEY)) || 0) + 1;
      localStorage.setItem(VIEWS_KEY, String(Math.min(n, 1000)));
      if (engaged(n, 0)) setReady(true);
    } catch {}
  }, [path]);

  // Or 20 seconds on the site.
  useEffect(() => {
    const t = setTimeout(() => { if (engaged(0, ENGAGE_MS)) setReady(true); }, ENGAGE_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  // Open once per page load, when engaged and allowed. Never on the first paint.
  useEffect(() => {
    if (!ready || asked.current || skipPath(path)) return;
    const kind = kindOfPrompt();
    if (!kind) return;
    asked.current = true;
    setTopics(readTopics());
    setStep(kind);
  }, [ready, path]);

  // Move focus into the card only when nothing else has it, so typing in a search box is never interrupted.
  useEffect(() => {
    if (step === 'closed') return;
    const a = document.activeElement;
    if (!a || a === document.body) box.current?.focus();
  }, [step]);

  if (step === 'closed' || skipPath(path) || !online) return null;

  const later = () => { remember('later'); setStep('closed'); };
  const never = () => { remember('never'); setStep('closed'); };

  async function yes() {
    setStep('working');
    try {
      const result = await subscribeDevice(topics, getChoice(), getTurnstileToken()); // the browser's own permission dialog opens here
      if (result === 'granted') { remember('yes'); setStep('topics'); }
      else if (result === 'denied') { remember('yes'); setStep('blocked'); }
      else { remember('later'); setStep('closed'); } // they dismissed the browser dialog
    } catch {
      setStep('error');
      clearTurnstileToken();
    }
  }

  async function saveTopics() {
    writeTopics(topics);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) {
        const r = await saveSubscription(sub, topics, getChoice(), getTurnstileToken());
        if (!r.ok && r.status === 403) clearTurnstileToken();
      }
    } catch { clearTurnstileToken(); }
    setStep('closed');
  }

  const none = !topics.urgent && !topics.guides;
  const title = { ask: 'Get alerts from Atlas Library?', ios: 'Get alerts on your iPhone', working: 'One moment…', topics: 'Notifications are on', blocked: 'Notifications are blocked', error: 'Could not turn on notifications', closed: '' }[step];
  const link = 'text-link underline underline-offset-4 hover:no-underline';

  return (
    <div
      ref={box} role="dialog" aria-modal="false" aria-labelledby="pp-title" aria-describedby="pp-body" tabIndex={-1}
      onKeyDown={(e) => { if (e.key === 'Escape' && (step === 'ask' || step === 'ios')) later(); }}
      className="not-print fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-24 z-40 rounded-xl border border-border bg-card p-4 shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring sm:right-auto sm:w-96"
    >
      <div className="flex items-start gap-3">
        <Bell className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 id="pp-title" className="font-semibold leading-snug">{title}</h2>
          <div id="pp-body" className="mt-1 text-sm text-muted-foreground" aria-live="polite">
            {step === 'ask' && <p>Get a short alert for urgent notices. Alerts for new guides will follow. You can change this any time on the <Link href="/settings" className={link}>Settings page</Link>.</p>}
            {step === 'ios' && <p>On iPhone, notifications only work after you add Atlas Library to your Home Screen (iOS 16.4 or later). Tap Share, then Add to Home Screen, and open Atlas Library from there. You can change alerts any time on the <Link href="/settings" className={link}>Settings page</Link>.</p>}
            {step === 'working' && <p>Waiting for your browser…</p>}
            {step === 'topics' && <p>Choose what you want to hear about. You can change this any time on the <Link href="/settings" className={link}>Settings page</Link>.</p>}
            {step === 'blocked' && <p>Your browser is blocking notifications for this site. Steps to allow them are on the <Link href="/settings" className={link}>Settings page</Link>.</p>}
            {step === 'error' && <p>Something went wrong. You can try again on the <Link href="/settings" className={link}>Settings page</Link>.</p>}
          </div>

          {step === 'topics' && (
            <div className="mt-3 space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox id="pp-urgent" checked={topics.urgent} onCheckedChange={(v) => setTopics({ ...topics, urgent: v === true })} />
                <Label htmlFor="pp-urgent" className="font-normal">Urgent notices</Label>
              </div>
              <div className="flex items-start gap-2">
                <Checkbox id="pp-guides" className="mt-0.5" checked={topics.guides} onCheckedChange={(v) => setTopics({ ...topics, guides: v === true })} aria-describedby="pp-guides-d" />
                <Label htmlFor="pp-guides" className="font-normal">New guides <span id="pp-guides-d" className="block text-xs text-muted-foreground">Saved now. Alerts for new guides are not sent yet.</span></Label>
              </div>
              {none && <p className="text-xs text-muted-foreground">Pick at least one, or turn notifications off on the Settings page.</p>}
            </div>
          )}

          <TurnstileWidget action="push_subscribe" />

          <div className="mt-4 flex flex-wrap gap-2">
            {step === 'ask' && (<>
              <Button size="sm" className="min-h-11" onClick={yes}>Yes, notify me</Button>
              <Button size="sm" variant="secondary" className="min-h-11" onClick={later}>Not now</Button>
              <Button size="sm" variant="ghost" className="min-h-11" onClick={never}>No thanks</Button>
            </>)}
            {step === 'ios' && (<>
              <Button asChild size="sm" className="min-h-11"><Link href="/install" onClick={() => remember('later')}>Show me how</Link></Button>
              <Button size="sm" variant="secondary" className="min-h-11" onClick={later}>Not now</Button>
              <Button size="sm" variant="ghost" className="min-h-11" onClick={never}>No thanks</Button>
            </>)}
            {step === 'topics' && <Button size="sm" className="min-h-11" disabled={none} onClick={saveTopics}>Done</Button>}
            {(step === 'blocked' || step === 'error') && <Button size="sm" variant="secondary" className="min-h-11" onClick={() => { if (step === 'error') remember('later'); setStep('closed'); }}>Close</Button>}
          </div>
        </div>
      </div>
    </div>
  );
}
