'use client';
// Reusable Turnstile widget. The shared script is loaded once and each mounted container is rendered
// through turnstile.render(), so widgets inside conditional forms and prompts still work.
// Once a token is stored in sessionStorage the widget unmounts; clearing the token re-renders it.
import { useEffect, useRef } from 'react';
import { setTurnstileToken, useTurnstileToken } from '@/lib/turnstile-token';

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';
const SCRIPT_ID = 'atlas-turnstile-script';
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const widgets = new Map<HTMLElement, string>();

export type TurnstileAction = 'comment' | 'feedback' | 'report_issue' | 'push_subscribe' | 'search_miss';

// Tokens are single-use. Parents clear the stored token after a submit; this resets any widget still on screen.
export function resetTurnstile() {
  const w = (window as any).turnstile;
  if (!w) return;
  try { for (const id of widgets.values()) w.reset(id); } catch {}
}

export function TurnstileWidget({ action, onVerify }: { action: TurnstileAction; onVerify?: (token: string) => void }) {
  const savedToken = useTurnstileToken();
  const host = useRef<HTMLDivElement>(null);
  const onVerifyRef = useRef(onVerify);
  onVerifyRef.current = onVerify;

  useEffect(() => {
    if (!SITE_KEY || savedToken || !host.current) return;
    const el = host.current;
    let stopped = false;
    let id = '';

    const render = () => {
      if (stopped || id || (el as any).__atlasTurnstileRendered) return;
      const w = (window as any).turnstile;
      if (!w?.render) return;
      (el as any).__atlasTurnstileRendered = true;
      id = String(w.render(el, {
        sitekey: SITE_KEY,
        action,
        size: 'flexible',
        theme: 'auto',
        callback: (token: string) => {
          if (!token) return;
          setTurnstileToken(token);
          onVerifyRef.current?.(token);
        },
        'expired-callback': () => onVerifyRef.current?.(''),
        'error-callback': () => onVerifyRef.current?.(''),
      }));
      widgets.set(el, id);
    };

    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    const onLoad = () => render();
    script.addEventListener('load', onLoad);
    render();
    // The script may already be loaded by another widget on the page.
    const timer = window.setInterval(() => {
      if ((window as any).turnstile) { render(); if (id) window.clearInterval(timer); }
    }, 150);

    return () => {
      stopped = true;
      script?.removeEventListener('load', onLoad);
      window.clearInterval(timer);
      const w = (window as any).turnstile;
      if (id && w?.remove) { try { w.remove(id); } catch {} }
      widgets.delete(el);
      delete (el as any).__atlasTurnstileRendered;
    };
  }, [action, savedToken]);

  if (!SITE_KEY || savedToken) return null;
  return (
    <div
      ref={host}
      className="cf-turnstile not-print"
      data-sitekey={SITE_KEY}
      data-action={action}
      data-size="flexible"
      data-theme="auto"
    />
  );
}
