'use client';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { fmt } from '@/lib/status';

type C = { id: string; body: string; created_at: string };

export default function Comments({ slug }: { slug: string }) {
  const [list, setList] = useState<C[]>([]);
  const [text, setText] = useState('');
  const [trap, setTrap] = useState('');
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [off, setOff] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/comments?slug=' + encodeURIComponent(slug))
      .then(async (r) => (r.status === 503 ? setOff(true) : setList(await r.json())))
      .catch(() => {});
  }, [slug]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return setNote({ text: 'Write a comment first.', error: true });
    setBusy(true);
    setNote(null);
    const r = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, body: text, website: trap }),
    });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setNote({ text: j.error || 'Something went wrong.', error: true });

    if (!j.pending) {
      setList((l) => [{ id: String(Date.now()), body: text.trim(), created_at: new Date().toISOString() }, ...l]);
    }
    setText('');
    setNote({
      text: j.pending
        ? 'Thank you! Your tip has been submitted for review.'
        : 'Thank you! Your tip has been posted anonymously.',
    });
  }

  if (off) return <p className="mt-12 text-sm text-muted-foreground">Comments are not set up yet.</p>;

  return (
    <section className="mt-12" aria-labelledby="comments">
      <h2 id="comments" className="text-xl font-semibold">Student tips &amp; comments</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Comments are anonymous and community-provided. They are screened automatically before appearing.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <label htmlFor="comment" className="sr-only">Your comment</label>
        <Textarea
          id="comment"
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
        <Button type="submit" disabled={busy || !text.trim()}>
          {busy ? 'Posting…' : 'Post anonymously'}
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
          {list.map((c) => (
            <li key={c.id} className="rounded-xl border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">Anonymous student · {fmt(c.created_at.slice(0, 10))}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{c.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">No student tips posted yet. Be the first to share one!</p>
      )}
    </section>
  );
}
