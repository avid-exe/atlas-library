'use client';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FEEDBACK_MAX, FEEDBACK_PAGE_MAX, FEEDBACK_TYPES } from '@/lib/feedback';
import { TurnstileWidget } from './TurnstileWidget';
import { clearTurnstileToken, getTurnstileToken } from '@/lib/turnstile-token';

// General site feedback. Safeguards match the comment box: hidden honeypot field, character cap, and the server
// rejects links, phone numbers and emails and limits how often one person can send.
export function FeedbackForm({ initialPage = '' }: { initialPage?: string }) {
  const here = usePathname();
  const [kind, setKind] = useState('');
  const [message, setMessage] = useState('');
  const [page, setPage] = useState(initialPage);
  const [trap, setTrap] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!kind) return setNote({ text: 'Choose what kind of feedback this is.', error: true });
    if (!message.trim()) return setNote({ text: 'Write a short message first.', error: true });
    const turnstileToken = getTurnstileToken();
    if (!turnstileToken) return setNote({ text: 'Please wait for verification to finish.', error: true });
    setBusy(true); setNote(null);
    const r = await fetch('/api/feedback', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, message, page, website: trap, turnstileToken }),
    }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    setBusy(false);
    if (!r) return setNote({ text: 'You seem to be offline. Try again when you are back online.', error: true });
    if (!r.ok) {
      clearTurnstileToken();
      return setNote({ text: j.error === 'not_configured' ? 'Feedback is not set up yet.' : j.error || 'Something went wrong.', error: true });
    }
    clearTurnstileToken();
    setKind(''); setMessage(''); setPage('');
    setNote({ text: 'Thank you. Your feedback was sent to the editors.' });
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border border-border bg-card p-5" noValidate>
      <p role="note" className="rounded-lg border border-review-border bg-review-bg p-3 text-sm text-review-text">
        Do not submit passwords or personal details. We cannot reply, so do not include a phone number or email address.
      </p>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">What kind of feedback is this?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {FEEDBACK_TYPES.map((t) => (
            <label key={t.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-background px-3 py-2 text-sm has-[:checked]:border-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring">
              <input type="radio" name="kind" value={t.id} checked={kind === t.id} onChange={() => setKind(t.id)} className="size-4 accent-[var(--primary)]" />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="fb-message">Your message</Label>
        <Textarea id="fb-message" rows={5} maxLength={FEEDBACK_MAX} value={message} onChange={(e) => setMessage(e.target.value)} aria-describedby="fb-count" className="bg-background" />
        <p id="fb-count" className="text-xs text-muted-foreground">{FEEDBACK_MAX - message.length} characters left. No links.</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="fb-page">Page this is about (optional)</Label>
        <Input id="fb-page" maxLength={FEEDBACK_PAGE_MAX} value={page} onChange={(e) => setPage(e.target.value)} placeholder={`For example: the guide name, or ${here || 'the page name'}`} className="bg-background" aria-describedby="fb-page-hint" />
        <p id="fb-page-hint" className="text-xs text-muted-foreground">A page name or path, not a web address.</p>
      </div>

      <TurnstileWidget action="feedback" />
      <input value={trap} onChange={(e) => setTrap(e.target.value)} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send feedback'}</Button>
        <p role="status" aria-live="polite" className={`min-h-5 text-sm ${note?.error ? 'font-medium text-destructive' : 'text-verified-text'}`}>{note?.text}</p>
      </div>
    </form>
  );
}
