'use client';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { fmt } from '@/lib/status';
import { TurnstileWidget } from '@/components/atlas/TurnstileWidget';
import { clearTurnstileToken, getTurnstileToken } from '@/lib/turnstile-token';

type C = { id: string; body: string; created_at: string; parent_id: string | null; is_admin: boolean };

export default function Comments({ slug }: { slug: string }) {
  const [list, setList] = useState<C[]>([]);
  const [text, setText] = useState('');
  const [trap, setTrap] = useState('');
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [off, setOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [replyTo, setReplyTo] = useState<C | null>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let stopped = false, loading = false, loaded = false;
    const controller = new AbortController();
    async function refresh() {
      if (loading || document.visibilityState !== 'visible' || !navigator.onLine) return;
      loading = true;
      try {
        const r = await fetch('/api/comments?slug=' + encodeURIComponent(slug), { credentials: 'omit', signal: controller.signal });
        if (stopped) return;
        if (r.ok) { setList(await r.json()); setOff(false); loaded = true; }
        // Only replace the thread when nothing has ever loaded; a later failure keeps what is on screen.
        else if (!loaded) setOff(true);
      } catch {} finally { loading = false; }
    }
    void refresh();
    // Comments do not need to be live to the second. One minute keeps the thread fresh without
    // spending the free hosting allowance, and returning to the tab checks immediately.
    const timer = setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    return () => { stopped = true; controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('focus', refresh); window.removeEventListener('online', refresh); };
  }, [slug]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return setNote({ text: 'Write a comment first.', error: true });
    const turnstileToken = getTurnstileToken();
    if (!turnstileToken) return setNote({ text: 'Please wait for verification to finish.', error: true });
    setBusy(true);
    setNote(null);
    try {
    const r = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, body: text, website: trap, parent_id: replyTo?.id, turnstileToken }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      clearTurnstileToken();
      return setNote({ text: j.error || 'Something went wrong.', error: true });
    }

    if (!j.pending) {
      const refreshed = await fetch('/api/comments?slug=' + encodeURIComponent(slug), { credentials: 'omit' });
      if (refreshed.ok) setList(await refreshed.json());
    }
    clearTurnstileToken();
    setText('');
    setReplyTo(null);
    setNote({
      text: j.pending
        ? 'Thank you! Your comment has been submitted for review.'
        : 'Thank you! Your comment has been posted anonymously.',
    });
    } catch { setNote({ text: 'Could not post your comment. Please try again.', error: true }); }
    finally { setBusy(false); }
  }

  const children = new Map<string, C[]>();
  for (const c of list) if (c.parent_id) children.set(c.parent_id, [...(children.get(c.parent_id) ?? []), c]);
  const thread = (c: C, nested = false): React.ReactNode => (
    <li key={c.id} className={nested ? 'border-t border-border pt-3' : 'rounded-xl border border-border bg-card p-4'}>
      <p className="text-xs text-muted-foreground"><span className={c.is_admin ? 'font-semibold text-foreground' : ''}>{c.is_admin ? 'Admin' : 'Anonymous student'}</span> · {fmt(c.created_at.slice(0, 10))}</p>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.body}</p>
      <Button type="button" size="sm" variant="ghost" className="mt-1" disabled={busy} onClick={() => { setReplyTo(c); setNote(null); composer.current?.focus(); }}>Reply</Button>
      {children.has(c.id) && <ul className={`mt-2 space-y-3 ${nested ? '' : 'border-l border-border pl-3 sm:pl-5'}`}>{children.get(c.id)!.map((r) => thread(r, true))}</ul>}
    </li>
  );

  if (off) return <p className="mt-12 text-sm text-muted-foreground">Comments are currently unavailable. Please try again later.</p>;

  return (
    <section className="mt-12" aria-labelledby="comments">
      <h2 id="comments" className="text-xl font-semibold">Student tips &amp; comments</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Comments are anonymous and community-provided. They are screened automatically before appearing.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        {replyTo && <div className="rounded-lg border border-border bg-muted p-3 text-sm"><div className="flex items-center justify-between gap-2"><span>Replying to {replyTo.is_admin ? 'Admin' : 'a student'}</span><Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setReplyTo(null)}>Cancel reply</Button></div><p className="line-clamp-2 break-words text-muted-foreground">{replyTo.body}</p></div>}
        <label htmlFor="comment" className="sr-only">Your comment</label>
        <Textarea
          id="comment"
          ref={composer}
          disabled={busy}
          rows={3}
          maxLength={600}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Share a tip or clarification for other students (no links or phone numbers)"
          className="bg-card"
        />
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{600 - text.length} characters left</span>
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
        <TurnstileWidget action="comment" />
        <Button type="submit" disabled={busy || !text.trim()}>
          {busy ? 'Posting…' : replyTo ? 'Reply anonymously' : 'Post anonymously'}
        </Button>
        {note && (
          <p
            role="status"
            aria-live="polite"
            className={`min-h-5 text-sm ${note.error ? 'text-destructive font-medium' : 'text-verified-text'}`}
          >
            {note.text}
          </p>
        )}
      </form>
      {list.length ? (
        <ul className="mt-6 space-y-3">
          {list.filter((c) => !c.parent_id).reverse().map((c) => thread(c))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">No student tips posted yet. Be the first to share one!</p>
      )}
    </section>
  );
}
