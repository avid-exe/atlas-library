'use client';
import { useEffect, useState } from 'react';
import { Check, Copy, Flag, Printer, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { TurnstileWidget } from './TurnstileWidget';
import { clearTurnstileToken, getTurnstileToken } from '@/lib/turnstile-token';

const KINDS = [
  ['outdated', 'Outdated information'],
  ['incorrect', 'Incorrect step or requirement'],
  ['broken_link', 'Official link not working'],
  ['other', 'Other feedback'],
];

export function GuideActions({
  slug,
  title,
  steps = [],
}: {
  slug: string;
  title: string;
  steps?: string[];
}) {
  const [url, setUrl] = useState('');
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState('outdated');
  const [note, setNote] = useState('');
  const [trap, setTrap] = useState('');
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSteps, setCopiedSteps] = useState(false);
  const [hasNativeShare, setHasNativeShare] = useState(false);

  useEffect(() => {
    setUrl(window.location.href);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      setHasNativeShare(true);
    }
  }, []);

  const handleShare = async () => {
    const shareData = {
      title: `${title} — UNILESA Atlas Library`,
      text: `Step-by-step verified guide for "${title}" at UNILESA:`,
      url: url || window.location.href,
    };

    if (hasNativeShare) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    // Fallback to WhatsApp
    const wa = `https://wa.me/?text=${encodeURIComponent(`${title} (UNILESA Atlas Library)\n${shareData.url}`)}`;
    window.open(wa, '_blank', 'noopener,noreferrer');
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url || window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
  };

  const copySteps = async () => {
    if (!steps.length) return;
    const formatted = `${title}\nUNILESA Atlas Library\n\nSteps:\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nFull guide: ${url || window.location.href}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedSteps(true);
      setTimeout(() => setCopiedSteps(false), 2000);
    } catch {}
  };

  const printGuide = () => {
    window.print();
  };

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const turnstileToken = getTurnstileToken();
    if (!turnstileToken) return setMsg({ text: 'Please wait for verification to finish.', error: true });
    setBusy(true);
    setMsg(null);
    const r = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, kind, note, website: trap, turnstileToken }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) {
      clearTurnstileToken();
      return setMsg({
        text: j.error === 'not_configured' ? 'Reporting is not set up yet.' : j.error || 'Something went wrong.',
        error: true,
      });
    }
    clearTurnstileToken();
    setNote('');
    setMsg({ text: 'Thank you. The editorial team will verify and update this guide.' });
  }

  return (
    <div className="mt-8 not-print">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={handleShare}>
          <Share2 className="mr-1.5 size-4" />
          Share
        </Button>
        <Button variant="secondary" size="sm" onClick={copyLink}>
          {copiedLink ? <Check className="mr-1.5 size-4 text-verified-text" /> : <Copy className="mr-1.5 size-4" />}
          {copiedLink ? 'Link copied!' : 'Copy link'}
        </Button>
        {steps.length > 0 && (
          <Button variant="secondary" size="sm" onClick={copySteps}>
            {copiedSteps ? <Check className="mr-1.5 size-4 text-verified-text" /> : <Copy className="mr-1.5 size-4" />}
            {copiedSteps ? 'Steps copied!' : 'Copy steps'}
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={printGuide} className="hidden sm:inline-flex">
          <Printer className="mr-1.5 size-4" />
          Print
        </Button>
        <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)} className="text-muted-foreground hover:text-foreground">
          <Flag className="mr-1.5 size-4" />
          Report issue
        </Button>
      </div>

      {open && (
        <form onSubmit={send} className="mt-4 space-y-3 rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            Help keep information accurate for all students. Do not submit passwords or sensitive contact numbers.
          </p>
          <div>
            <label className="block text-xs font-medium text-foreground" htmlFor="rk">
              What is wrong?
            </label>
            <select
              id="rk"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {KINDS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground" htmlFor="rn">
              Details (optional)
            </label>
            <Textarea
              id="rn"
              rows={3}
              maxLength={400}
              placeholder="e.g. The portal URL changed to unilesaservices.com.ng"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 bg-background"
            />
          </div>
          <input
            value={trap}
            onChange={(e) => setTrap(e.target.value)}
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="absolute -left-[9999px]"
          />
          <TurnstileWidget action="report_issue" />
          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? 'Sending…' : 'Submit report'}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
          {msg && (
            <p
              role="status"
              aria-live="polite"
              className={`text-sm ${msg.error ? 'text-destructive font-medium' : 'text-verified-text'}`}
            >
              {msg.text}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
