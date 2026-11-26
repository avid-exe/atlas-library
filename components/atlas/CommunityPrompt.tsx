'use client';
// One-time, dismissible invite to the Atlas Library WhatsApp community. It is a small non-modal card,
// never a forced dialog: Escape, the close button or "Not now" all dismiss it for good.
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { COMMUNITY_URL, communityPromptSeen, rememberCommunityChoice } from '@/lib/community';
import { ENGAGE_MS, VIEWS_KEY, engaged, skipPath } from '@/lib/push-prompt';
import { WhatsAppIcon } from './WhatsAppIcon';

export function CommunityPrompt() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const asked = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  // Keep the invite off the first paint: show it after real engagement, like the notification prompt.
  useEffect(() => {
    try {
      const n = (Number(localStorage.getItem(VIEWS_KEY)) || 0) + 1;
      localStorage.setItem(VIEWS_KEY, String(Math.min(n, 1000)));
      if (engaged(n, 0)) setReady(true);
    } catch {}
  }, [path]);

  useEffect(() => {
    const t = setTimeout(() => setReady(true), ENGAGE_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready || asked.current || communityPromptSeen() || skipPath(path)) return;
    asked.current = true;
    setOpen(true);
  }, [ready, path]);

  // Never steal focus from something the student is already using.
  useEffect(() => {
    if (!open) return;
    const a = document.activeElement;
    if (!a || a === document.body) box.current?.focus();
  }, [open]);

  function close(choice: 'joined' | 'dismissed') {
    rememberCommunityChoice(choice);
    setOpen(false);
  }

  if (!open || skipPath(path)) return null;

  return (
    <div
      ref={box} role="dialog" aria-modal="false" aria-labelledby="community-title" aria-describedby="community-body" tabIndex={-1}
      onKeyDown={(e) => { if (e.key === 'Escape') close('dismissed'); }}
      className="not-print fixed right-3 bottom-[max(5.75rem,calc(env(safe-area-inset-bottom)+5.75rem))] z-40 w-[calc(100%-1.5rem)] max-w-sm rounded-xl border border-border bg-card p-4 shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-ring sm:bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:w-96"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <WhatsAppIcon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 id="community-title" className="font-semibold leading-snug">Join Our Community</h2>
            <button
              type="button" onClick={() => close('dismissed')} aria-label="Close community invite"
              className="-mr-1 -mt-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <p id="community-body" className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Ask questions and get quick updates with other UNILESA students on WhatsApp. You can leave any time.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild size="sm" className="min-h-11" onClick={() => close('joined')}>
              <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="size-4" />
                Join Our Community
              </a>
            </Button>
            <Button size="sm" variant="ghost" className="min-h-11" onClick={() => close('dismissed')}>Not now</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
