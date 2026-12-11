'use client';
import { ReactNode, useCallback, useEffect, useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { NeutralBadge, StatusBadge } from '@/components/atlas/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { FEEDBACK_TYPES } from '@/lib/feedback';
import { MAX_RECOMMENDED } from '@/lib/recommend';
import { audienceText } from '@/lib/audience';
import { ST_VALUES, daysLeft, fmt, label as statusLabel, statusOf } from '@/lib/status';
import { DraftTools, clearDraft } from '@/components/atlas/DraftTools';
import type { GuideSuggestion } from '@/lib/guide-suggestions';

type R = Record<string, any>;
async function call(method: string, path: string, body?: unknown) {
  const r = await fetch('/api/admin/' + path, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { ok: r.ok, status: r.status, j: (await r.json().catch(() => ({}))) as R };
}
const today = () => new Date().toISOString().slice(0, 10);
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

function Confirm({ title, onConfirm, children }: { title: string; onConfirm: () => void; children: ReactNode }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>This can&apos;t be undone.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-expired-text text-primary-foreground hover:bg-expired-text/85">Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
const Row = ({ children }: { children: ReactNode }) => (
  <li className="hover-lift flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">{children}</li>
);
const Field = ({ id, label, children }: { id: string; label: string; children: ReactNode }) => (
  <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label>{children}</div>
);

function SignIn({ onDone }: { onDone: (user: string) => void }) {
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="mx-auto mt-10 max-w-sm rounded-xl border border-border bg-card p-6">
      <h1 className="text-xl font-semibold">Admin sign in</h1>
      <form className="mt-4 space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        const r = await call('POST', 'auth', { username: name, password: pw });
        setBusy(false);
        r.ok ? onDone(r.j.user) : setErr(r.j.error || 'Wrong username or password.');
      }}>
        <Label htmlFor="username">Username</Label>
        <Input id="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} aria-invalid={!!err} />
        <Label htmlFor="pw">Password</Label>
        <Input id="pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} aria-invalid={!!err} />
        <p role="status" className="min-h-5 text-sm text-expired-text">{err}</p>
        <Button type="submit" className="w-full" disabled={busy}>Sign in</Button>
      </form>
    </div>
  );
}

type SearchProps = { q: string; setQ: (v: string) => void };

// Every word typed must appear somewhere in the listed fields, so "ada hostel" narrows the list down.
const has = (q: string, ...fields: unknown[]) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = fields.map((f) => String(f ?? '')).join(' ').toLowerCase();
  return words.every((w) => text.includes(w));
};

// One search box at the top of each tab. The text is kept in AdminApp, so it survives switching tabs.
function SearchBar({ id, label, hint, value, onChange, shown }: { id: string; label: string; hint: string; value: string; onChange: (v: string) => void; shown: number }) {
  return (
    <div className="mb-4">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1 flex max-w-sm items-center gap-2">
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
        <Input id={id} type="search" autoComplete="off" placeholder={hint} value={value} onChange={(e) => onChange(e.target.value)} className="h-9 bg-card pl-9" />
        {value && <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}>Clear</Button>}
      </div>
      <p role="status" aria-live="polite" className="mt-1.5 min-h-5 text-xs text-muted-foreground">{shown} {shown === 1 ? 'result' : 'results'}</p>
    </div>
  );
}

// Pick up to 3 published guides to recommend under an update. Guides that are no longer published stay listed
// so the editor can see and remove them, but students never see them.
function GuidePicker({ id, guides, value, onChange }: { id: string; guides: R[]; value: string[]; onChange: (v: string[]) => void }) {
  const [q, setQ] = useState('');
  const full = value.length >= MAX_RECOMMENDED;
  const list = guides.filter((g) => g.published && has(q, g.title, g.slug, g.category)).slice(0, 50);
  const info = (slug: string) => guides.find((g) => g.slug === slug);
  return (
    <fieldset className="space-y-3 rounded-xl border border-border p-4">
      <legend className="px-1 text-sm font-medium">Recommended guides (optional, up to {MAX_RECOMMENDED})</legend>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        Shown as cards under the update. If a guide is later unpublished or deleted, students stop seeing it. If you pick exactly one and send the update as a notification, tapping the notification opens that guide.
      </p>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Selected guides">
          {value.map((slug) => {
            const g = info(slug);
            const live = !!g && g.published;
            return (
              <li key={slug} className="flex items-center gap-1 rounded-full border border-border bg-muted py-0.5 pl-3 text-sm">
                <span>{g?.title ?? slug}{!live && <span className="text-xs text-muted-foreground"> (hidden: {g ? 'not published' : 'deleted'})</span>}</span>
                <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${g?.title ?? slug}`} onClick={() => onChange(value.filter((x) => x !== slug))}>Remove</Button>
              </li>
            );
          })}
        </ul>
      )}
      <Label htmlFor={`${id}-q`} className="sr-only">Search published guides</Label>
      <Input id={`${id}-q`} type="search" autoComplete="off" placeholder="Search published guides" value={q} onChange={(e) => setQ(e.target.value)} className="h-9 bg-card" aria-describedby={`${id}-hint`} />
      <div role="group" aria-label="Published guides" className="max-h-48 space-y-1.5 overflow-y-auto">
        {list.map((g) => {
          const on = value.includes(g.slug);
          return (
            <div key={g.slug} className="flex items-center gap-2">
              <Checkbox id={`${id}-${g.slug}`} checked={on} disabled={!on && full} onCheckedChange={(v) => onChange(v === true ? [...value, g.slug] : value.filter((x) => x !== g.slug))} />
              <Label htmlFor={`${id}-${g.slug}`} className="font-normal">{g.title} <span className="text-xs text-muted-foreground">{g.category}</span></Label>
            </div>
          );
        })}
        {!list.length && <p className="text-sm text-muted-foreground">{guides.some((g) => g.published) ? 'No published guides match.' : 'No published guides yet.'}</p>}
      </div>
      <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{value.length} of {MAX_RECOMMENDED} selected{full ? '. Remove one to pick another.' : '.'}</p>
    </fieldset>
  );
}

export default function AdminApp() {
  const [st, setSt] = useState<{ admin: boolean; user: string | null; configured: boolean } | null>(null);
  const [tab, setTab] = useState('comments');
  const [prefillGuide, setPrefillGuide] = useState<string | null>(null);
  const [comments, setComments] = useState<R[]>([]);
  const faculties: R[] = [];
  const departments: R[] = [];
  // Search text per tab. Kept here (not inside each tab) so it is still there after switching tabs.
  const [search, setSearch] = useState<Record<string, string>>({});
  const loadComments = useCallback(async () => { const r = await call('GET', 'data/comments'); setComments(r.j.rows ?? []); }, []);
  useEffect(() => { call('GET', 'auth').then((r) => setSt(r.j as any)); }, []);
  useEffect(() => { if (st?.admin) { loadComments(); } }, [st?.admin, loadComments]);

  if (!st) return <p className="text-muted-foreground">Loading…</p>;
  if (!st.configured) return <p>Admin is not set up. Add SUPABASE_URL, SUPABASE_SERVICE_KEY, IP_SALT and ADMIN_USERS (or ADMIN_PASSWORD) to your environment variables, then redeploy.</p>;
  if (!st.admin) return <SignIn onDone={(user) => setSt({ ...st, admin: true, user })} />;
  const pending = comments.filter((c) => !c.approved).length;
  const bind = (k: string): SearchProps => ({ q: search[k] ?? '', setQ: (v) => setSearch((p) => ({ ...p, [k]: v })) });

  const handleCreateFromSearch = (term: string) => {
    setPrefillGuide(term);
    setTab('guides');
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
        <div className="flex items-center gap-3">
          {st.user && <span className="text-sm text-muted-foreground">Signed in as <strong className="font-medium text-foreground">{st.user}</strong></span>}
          <Button variant="secondary" size="sm" onClick={async () => { await call('DELETE', 'auth'); setSt({ ...st, admin: false, user: null }); }}>Sign out</Button>
        </div>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <div className="max-w-full overflow-x-auto pb-1">
          <TabsList>
            <TabsTrigger value="comments" className="gap-2">
              Comments {pending > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground" aria-label={`${pending} pending`}>{pending}</span>}
            </TabsTrigger>
            <TabsTrigger value="guides">Guides</TabsTrigger>
            <TabsTrigger value="updates">Updates</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
            <TabsTrigger value="searches">Searches</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="comments" className="mt-6"><CommentsTab comments={comments} reload={loadComments} {...bind('comments')} /></TabsContent>
        <TabsContent value="guides" className="mt-6">
          <GuidesTab faculties={faculties} departments={departments} prefillTitle={prefillGuide} onClearPrefill={() => setPrefillGuide(null)} {...bind('guides')} />
        </TabsContent>
        <TabsContent value="updates" className="mt-6"><UpdatesTab faculties={faculties} departments={departments} {...bind('updates')} /></TabsContent>
        <TabsContent value="reports" className="mt-6"><ReportsTab {...bind('reports')} /></TabsContent>
        <TabsContent value="searches" className="mt-6"><SearchesTab onCreateGuide={handleCreateFromSearch} {...bind('searches')} /></TabsContent>
        <TabsContent value="history" className="mt-6"><HistoryTab {...bind('history')} /></TabsContent>
      </Tabs>
    </>
  );
}

function VisibilityButton({ table, id, visible, reload }: { table: 'guides' | 'announcements'; id: string; visible: boolean; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <div className="space-y-1"><Button size="sm" variant="secondary" disabled={busy} onClick={async () => {
    setBusy(true); setError('');
    try {
      const r = await call('PATCH', 'data/' + table, { id, [table === 'guides' ? 'published' : 'active']: !visible });
      if (!r.ok) { setError(r.j.error || 'Could not change visibility.'); return; }
      reload();
    } catch { setError('Could not change visibility. Try again.'); }
    finally { setBusy(false); }
  }}>{busy ? 'Saving…' : visible ? 'Hide' : 'Show'}</Button>{error && <p role="alert" className="max-w-60 text-xs text-destructive">{error}</p>}</div>;
}

function InboxHide({ table, id, term, hidden, reload }: { table: 'reports' | 'search_misses'; id?: string; term?: string; hidden: boolean; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <div><Button size="sm" variant="secondary" disabled={busy} onClick={async () => {
    setBusy(true); setError('');
    try { const r = await call('PATCH', 'data/' + table, { id, term, hidden: !hidden }); if (!r.ok) setError(r.j.error || 'Update failed.'); else reload(); }
    catch { setError('Could not update. Try again.'); } finally { setBusy(false); }
  }}>{busy ? 'Saving…' : hidden ? 'Show' : 'Hide'}</Button>{error && <p role="alert" className="text-xs text-destructive">{error}</p>}</div>;
}

function CommentsTab({ comments, reload, q, setQ }: { comments: R[]; reload: () => void } & SearchProps) {
  const [replyId, setReplyId] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyNote, setReplyNote] = useState('');
  const sorted = [...comments]
    .filter((c) => has(q, c.guide_slug, c.body, c.ai_verdict, c.ai_reason, c.approved ? 'approved' : 'pending'))
    .sort((a, b) => Number(a.approved) - Number(b.approved) || b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-4">
      <SearchBar id="s-comments" label="Search comments" hint="Guide, text or AI verdict" value={q} onChange={setQ} shown={sorted.length} />
      {replyNote && <p role="status" className="text-sm">{replyNote}</p>}
      {!sorted.length ? (
        <p className="text-muted-foreground">{q.trim() ? 'No comments match your search.' : 'No comments yet.'}</p>
      ) : (
        <ul className="space-y-3">
          {sorted.map((c) => (
            <li key={c.id} className="hover-lift rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                {c.approved
                  ? <span className="inline-flex items-center rounded-full border border-verified-border bg-verified-bg px-2.5 py-0.5 text-xs font-medium text-verified-text">Approved</span>
                  : <NeutralBadge>Pending</NeutralBadge>}
                {c.ai_verdict && <NeutralBadge>AI: {c.ai_verdict}</NeutralBadge>}
                {c.is_admin && <NeutralBadge>Admin</NeutralBadge>}
                {c.parent_id && <NeutralBadge>Reply</NeutralBadge>}
                {c.ai_reason && <span className="text-sm text-muted-foreground">{c.ai_reason}</span>}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{c.guide_slug} · {new Date(c.created_at).toLocaleString('en-GB', { timeZone: 'UTC' })}</p>
              <p className="mt-2 whitespace-pre-wrap">{c.body}</p>
              {c.parent_id && <p className="mt-2 text-xs text-muted-foreground">Replying to: {comments.find((p) => p.id === c.parent_id)?.body ?? 'Earlier comment'}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant={c.approved ? 'secondary' : 'default'} onClick={async () => { await call('PATCH', 'data/comments', { id: c.id, approved: !c.approved }); reload(); }}>
                  {c.approved ? 'Hide' : 'Approve'}
                </Button>
                <Button size="sm" variant="secondary" disabled={!c.approved || replyBusy} onClick={() => { setReplyId(c.id); setReply(''); setReplyNote(''); }}>Reply as admin</Button>
                <Confirm title="Delete this comment and its replies?" onConfirm={async () => { await call('DELETE', 'data/comments?key=' + c.id); reload(); }}>
                  <Button size="sm" variant="ghost">Delete</Button>
                </Confirm>
              </div>
              {replyId === c.id && <form className="mt-3 space-y-2" onSubmit={async (e) => {
                e.preventDefault(); setReplyBusy(true); setReplyNote('');
                try {
                  const r = await call('POST', 'comments/reply', { parent_id: c.id, body: reply });
                  if (!r.ok) { setReplyNote(r.j.error || 'Could not post reply.'); return; }
                  setReplyId(null); setReply(''); setReplyNote('Admin reply posted.'); reload();
                } catch { setReplyNote('Could not post reply. Try again.'); }
                finally { setReplyBusy(false); }
              }}>
                <Label htmlFor={`admin-reply-${c.id}`}>Your admin reply</Label>
                <Textarea id={`admin-reply-${c.id}`} value={reply} onChange={(e) => setReply(e.target.value)} minLength={3} maxLength={600} required disabled={replyBusy} />
                <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" disabled={replyBusy || reply.trim().length < 3}>{replyBusy ? 'Posting…' : 'Post reply'}</Button><Button type="button" variant="ghost" size="sm" disabled={replyBusy} onClick={() => setReplyId(null)}>Cancel</Button></div>
              </form>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const emptyGuide: R = { slug: '', title: '', category: '', summary: '', steps: '', mistakes: '', images: [], source_title: '', source_owner: 'UNILESA', source_url: '', last_verified: null, published: true, key_facts: '', troubleshooting: '', related: '', valid_until: null, status_override: '', audience_faculties: [], audience_departments: [] };

const toForm = (r: R): R => ({
  ...r, steps: (r.steps ?? []).join('\n'), mistakes: (r.mistakes ?? []).join('\n'), images: r.images ?? [],
  key_facts: (r.key_facts ?? []).map((f: R) => `${f.label}: ${f.value}`).join('\n'),
  troubleshooting: (r.troubleshooting ?? []).map((t: R) => `${t.q} | ${t.a}`).join('\n'),
  related: (r.related ?? []).join(', '), valid_until: r.valid_until ?? null, status_override: r.status_override ?? '',
  audience_faculties: r.audience_faculties ?? [], audience_departments: r.audience_departments ?? [],
});
const split = (l: string, d: string) => { const i = l.indexOf(d); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; };
const fromForm = (g: R): R => ({
  ...g, slug: slugify(g.slug), steps: lines(g.steps), mistakes: lines(g.mistakes), last_verified: g.last_verified || null, valid_until: g.valid_until || null, status_override: g.status_override || null,
  key_facts: lines(g.key_facts).filter((l) => l.includes(':')).map((l) => split(l, ':')).filter(([a, b]) => a && b).map(([label, value]) => ({ label, value })),
  troubleshooting: lines(g.troubleshooting).filter((l) => l.includes('|')).map((l) => split(l, '|')).filter(([a, b]) => a && b).map(([q, a]) => ({ q, a })),
  related: g.related.split(',').map((x: string) => x.trim()).filter(Boolean),
});

function attention(r: R): string | null {
  if (!r.published || r.status_override === 'closed' || (!r.status_override && r.valid_until && r.valid_until < today())) return null;
  if (r.link_ok === false) return 'Official link is not working';
  if (r.status_override) return null; // an editor set the status by hand, so the date rules do not apply
  if (!r.last_verified) return 'Never verified';
  const left = daysLeft(r.last_verified);
  if (left !== null && left < 0) return 'Expired: not re-verified in over 90 days';
  if (left !== null && left <= 14) return `Expires in ${left} day${left === 1 ? '' : 's'}`;
  return null;
}

function GuidesTab({ faculties, departments, prefillTitle, onClearPrefill, q, setQ }: { faculties: R[]; departments: R[]; prefillTitle?: string | null; onClearPrefill?: () => void } & SearchProps) {
  const [rows, setRows] = useState<R[]>([]);
  const [editing, setEditing] = useState<{ row: R; isNew: boolean } | null>(null);
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => { const r = await call('GET', 'data/guides'); setRows(r.j.rows ?? []); }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (prefillTitle) {
      setEditing({
        row: { ...emptyGuide, title: prefillTitle, slug: slugify(prefillTitle) },
        isNew: true,
      });
      onClearPrefill?.();
    }
  }, [prefillTitle, onClearPrefill]);

  if (editing) {
    return <GuideEditor faculties={faculties} departments={departments} initial={editing.row} isNew={editing.isNew} onCancel={() => setEditing(null)} onDone={(note) => { setEditing(null); setMsg(note || 'Guide saved.'); load(); }} />;
  }

  const needs = rows.map((r) => ({ r, why: attention(r) })).filter((x) => x.why);
  const filteredRows = rows.filter((r) => has(q, r.title, r.slug, r.category, r.summary, r.published ? 'showing' : 'draft hidden'));
  const edit = (r: R) => { setMsg(''); setEditing({ row: toForm(r), isNew: false }); };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => { setMsg(''); setEditing({ row: emptyGuide, isNew: true }); }}>
            <Plus className="mr-1.5 size-4" /> New guide
          </Button>
          <Button variant="secondary" onClick={async () => { const r = await call('POST', 'seed'); setMsg(r.ok ? 'Starter guides imported.' : r.j.error || 'Import failed.'); load(); }}>
            Import starter guides
          </Button>
        </div>
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">{msg}</p>
      <div className="mt-2"><SearchBar id="s-guides" label="Search guides" hint="Title, slug, category or summary" value={q} onChange={setQ} shown={filteredRows.length} /></div>
      {needs.length > 0 && (
        <section className="mt-2 rounded-xl border border-review-border bg-review-bg p-4 text-review-text" aria-label="Needs attention">
          <h3 className="font-semibold">Needs attention ({needs.length})</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {needs.map(({ r, why }) => (
              <li key={r.slug} className="flex flex-wrap items-center justify-between gap-2">
                <span><strong>{r.title}</strong>: {why}</span>
                <Button size="sm" variant="secondary" onClick={() => edit(r)}>Open</Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {rows.length ? (
        <ul className="mt-4 space-y-3">
          {filteredRows.map((r) => (
            <Row key={r.slug}>
              <div>
                <p className="font-medium">{r.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span className="text-xs">{r.category}</span>
                  <span className="text-xs font-mono text-muted-foreground/80">/{r.slug}</span>
                  {r.published ? <StatusBadge status={statusOf(r.last_verified, r.valid_until, r.status_override)} /> : <NeutralBadge>Hidden / draft</NeutralBadge>}
                  {r.published && r.status_override && <NeutralBadge>Status set by hand</NeutralBadge>}
                </div>
                {r.last_verified && r.verified_by && <p className="mt-1 text-xs text-muted-foreground">Last verified by {r.verified_by} on {fmt(r.last_verified)}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => edit(r)}>Edit</Button>
                <VisibilityButton table="guides" id={r.slug} visible={!!r.published} reload={load} />
                <Confirm title={`Delete "${r.title}"?`} onConfirm={async () => { await call('DELETE', 'data/guides?key=' + r.slug); load(); }}>
                  <Button size="sm" variant="ghost">Delete</Button>
                </Confirm>
              </div>
            </Row>
          ))}
          {!filteredRows.length && <p className="text-muted-foreground">No guides match your search.</p>}
        </ul>
      ) : (
        <p className="mt-2 rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          No guides in the database yet. The public site shows the starter guides until you add or import guides here.
        </p>
      )}
    </div>
  );
}

function GuideEditor({ faculties, departments, initial, isNew, onDone, onCancel }: { faculties: R[]; departments: R[]; initial: R; isNew: boolean; onDone: (note?: string) => void; onCancel: () => void }) {
  const [g, setG] = useState<R>(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState<(GuideSuggestion & { steps: string; title: string }) | null>(null);
  const [suggestionNote, setSuggestionNote] = useState('');
  const suggestionStale = !!suggestion && (suggestion.steps !== g.steps || suggestion.title !== g.title);
  const set = (k: string, v: unknown) => setG((p) => ({ ...p, [k]: v }));

  async function onFiles(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (!/image\/(png|jpeg|webp|gif)/.test(f.type)) { setMsg(`${f.name}: use png, jpg, webp or gif.`); continue; }
      if (f.size > 3 * 1024 * 1024) { setMsg(`${f.name} is over 3 MB.`); continue; }
      setMsg('Uploading…');
      const fd = new FormData(); fd.append('file', f);
      const r = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(j.error || 'Upload failed.'); continue; }
      setMsg('');
      setG((p) => ({ ...p, images: [...p.images, { src: j.url, alt: '', caption: '' }] }));
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!g.title.trim() || !g.slug.trim()) return setMsg('Title and slug are required.');
    if (g.images.some((i: R) => !i.alt.trim())) return setMsg('Every image needs alt text.');
    setSaving(true); setMsg('Saving…');
    const r = await call('POST', 'data/guides', fromForm(g));
    setSaving(false);
    if (r.ok) { clearDraft('atlas-draft-guide-' + (initial.slug || 'new')); onDone(r.j.notificationWarning || 'Guide saved.'); } else setMsg(r.j.error || 'Save failed.');
  }

  return (
    <form onSubmit={save} className="max-w-[760px] space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{isNew ? 'New guide' : 'Edit guide'}</h2>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
      <DraftTools storageKey={"atlas-draft-guide-" + (initial.slug || "new")} value={g} restore={setG} />
      <Field id="g-title" label="Title"><Input id="g-title" value={g.title} onChange={(e) => { set('title', e.target.value); if (isNew) set('slug', slugify(e.target.value)); }} /></Field>
      <Field id="g-slug" label="Slug"><Input id="g-slug" value={g.slug} readOnly={!isNew} onChange={(e) => set('slug', slugify(e.target.value))} className="read-only:bg-muted" /></Field>
      <Field id="g-cat" label="Category"><Input id="g-cat" value={g.category} onChange={(e) => set('category', e.target.value)} /></Field>
      <Field id="g-sum" label="Summary"><Textarea id="g-sum" rows={2} value={g.summary} onChange={(e) => set('summary', e.target.value)} /></Field>
      <Field id="g-kf" label="At a glance (one per line, Label: value)"><Textarea id="g-kf" rows={3} placeholder={'Opens: Friday, 6 November, 10:00 a.m.\nWho: Fresh and returning students'} value={g.key_facts} onChange={(e) => set('key_facts', e.target.value)} /></Field>
      <Field id="g-steps" label="Steps (one per line)"><Textarea id="g-steps" rows={5} value={g.steps} onChange={(e) => set('steps', e.target.value)} /></Field>
      <section className="space-y-3 rounded-xl border border-border bg-muted/40 p-4" aria-label="AI writing suggestions">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h3 className="text-sm font-medium">Let Groq draft the short version</h3><p className="mt-1 text-xs text-muted-foreground">Uses your steps to suggest a summary and at-a-glance facts. Review before applying.</p></div>
          <Button type="button" variant="secondary" size="sm" disabled={suggesting || saving || String(g.steps).trim().length < 20} onClick={async () => {
            setSuggesting(true); setSuggestionNote(''); setSuggestion(null);
            const steps = g.steps, title = g.title;
            try {
              const r = await call('POST', 'guides/suggest', { steps, title });
              if (!r.ok) { setSuggestionNote(r.j.error || 'Could not generate suggestions.'); return; }
              setSuggestion({ ...(r.j as GuideSuggestion), steps, title });
            } catch { setSuggestionNote('Could not reach Groq. Please try again.'); }
            finally { setSuggesting(false); }
          }}>{suggesting ? 'Drafting…' : 'Suggest with Groq'}</Button>
        </div>
        {suggestionNote && <p role="status" className="text-sm">{suggestionNote}</p>}
        {suggestion && <div className="space-y-3">
          {suggestionStale && <p role="status" className="text-sm text-review-text">Your title or steps changed. Generate a new suggestion before applying.</p>}
          <div><h4 className="text-xs font-semibold">Suggested summary</h4><p className="mt-1 text-sm">{suggestion.summary}</p><Button type="button" variant="secondary" size="sm" className="mt-2" disabled={suggestionStale || saving} onClick={() => { set('summary', suggestion.summary); setSuggestionNote('Summary applied to the draft. Save the guide when ready.'); }}>{g.summary ? 'Replace summary' : 'Use summary'}</Button></div>
          <div><h4 className="text-xs font-semibold">Suggested at-a-glance facts</h4>
            {suggestion.key_facts.length ? <><ul className="mt-2 space-y-2">{suggestion.key_facts.map((f, i) => <li key={i} className="text-sm"><strong>{f.label}:</strong> {f.value}<p className="mt-0.5 text-xs text-muted-foreground">From your steps: “{f.evidence}”</p></li>)}</ul><Button type="button" variant="secondary" size="sm" className="mt-2" disabled={suggestionStale || saving} onClick={() => { set('key_facts', suggestion.key_facts.map((f) => `${f.label}: ${f.value}`).join('\n')); setSuggestionNote('At-a-glance facts applied to the draft. Save the guide when ready.'); }}>{g.key_facts ? 'Replace at-a-glance facts' : 'Use at-a-glance facts'}</Button></> : <p className="mt-1 text-sm text-muted-foreground">No specific facts found in the steps. Your existing facts will stay as they are.</p>}
          </div>
          <Button type="button" size="sm" variant="ghost" onClick={() => setSuggestion(null)}>Dismiss suggestions</Button>
        </div>}
      </section>
      <Field id="g-mis" label="Mistakes to avoid (one per line)"><Textarea id="g-mis" rows={3} value={g.mistakes} onChange={(e) => set('mistakes', e.target.value)} /></Field>
      <Field id="g-ts" label="If something goes wrong (one per line, Question | Answer). Only add answers confirmed by the office."><Textarea id="g-ts" rows={3} placeholder="My PIN did not arrive | Answer confirmed by Student Affairs" value={g.troubleshooting} onChange={(e) => set('troubleshooting', e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="g-sn" label="Source name"><Input id="g-sn" value={g.source_title} onChange={(e) => set('source_title', e.target.value)} /></Field>
        <Field id="g-so" label="Source owner"><Input id="g-so" value={g.source_owner} onChange={(e) => set('source_owner', e.target.value)} /></Field>
      </div>
      <Field id="g-url" label="Official source URL"><Input id="g-url" type="url" value={g.source_url} onChange={(e) => set('source_url', e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="g-rel" label="Related guides (slugs, comma separated)"><Input id="g-rel" value={g.related} onChange={(e) => set('related', e.target.value)} /></Field>
        <Field id="g-vu" label="Valid until (guide shows Closed after this date)"><Input id="g-vu" type="date" value={g.valid_until ?? ''} onChange={(e) => set('valid_until', e.target.value || null)} /></Field>
      </div>
      <Field id="g-schedule" label="Schedule publication (your local time, optional)"><Input id="g-schedule" type="datetime-local" value={g.publish_at ? new Date(new Date(g.publish_at).getTime() - new Date(g.publish_at).getTimezoneOffset() * 60000).toISOString().slice(0,16) : ''} onChange={(e) => setG((p) => ({ ...p, publish_at: e.target.value ? new Date(e.target.value).toISOString() : null, published: e.target.value ? false : p.published }))} /><p className="text-xs text-muted-foreground">Stays unpublished until the scheduled job runs. Clear this to publish manually.</p></Field>
      <Field id="g-lv" label="Last checked against the official source">
        <div className="flex flex-wrap gap-2">
          <Input id="g-lv" type="date" max={today()} value={g.last_verified ?? ''} onChange={(e) => set('last_verified', e.target.value || null)} className="max-w-48" />
          <Button type="button" variant="secondary" onClick={() => set('last_verified', today())}>Checked today</Button>
        </div>
      </Field>
      <Field id="g-status" label="Status shown to students (optional)">
        <select id="g-status" value={g.status_override ?? ''} onChange={(e) => set('status_override', e.target.value)} aria-describedby="g-status-hint" className="flex h-9 w-full max-w-sm rounded-md border border-input bg-card px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm">
          <option value="">Automatic (now: {statusLabel[statusOf(g.last_verified || null, g.valid_until || null)]})</option>
          {ST_VALUES.map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
        </select>
        <p id="g-status-hint" className="text-xs text-muted-foreground">Automatic uses the last source-check date and Valid until. A manual status takes priority. Changing the date does not clear a manual status, and changing the status does not erase the check history.</p>
        <p className="text-sm">Students will see: <strong>{statusLabel[statusOf(g.last_verified || null, g.valid_until || null, g.status_override || null)]}</strong>{g.last_verified ? ` · Last source check: ${fmt(g.last_verified)}` : ' · No source check recorded'}</p>
      </Field>
      <div className="flex items-center gap-2">
        <Checkbox id="g-pub" disabled={!!g.publish_at} checked={!!g.published && !g.publish_at} onCheckedChange={(v) => set('published', v === true)} />
        <Label htmlFor="g-pub">Published</Label>
      </div>
      <fieldset className="space-y-3 rounded-xl border border-border p-4">
        <legend className="px-1 text-sm font-medium">Images (optional)</legend>
        <Input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple aria-label="Upload images (png, jpg, webp, gif, max 3 MB)" onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
        <p className="text-xs text-muted-foreground">png, jpg, webp or gif, max 3 MB each.</p>
        {g.images.map((img: R, i: number) => (
          <div key={img.src} className="flex flex-col gap-3 sm:flex-row">
            <img src={img.src} alt={img.alt || 'Uploaded image preview'} className="size-20 rounded-lg border border-border object-cover" />
            <div className="flex-1 space-y-2">
              <Input aria-label="Alt text (required)" placeholder="Alt text (required)" value={img.alt} onChange={(e) => set('images', g.images.map((x: R, j: number) => (j === i ? { ...x, alt: e.target.value } : x)))} />
              <Input aria-label="Caption (optional)" placeholder="Caption (optional)" value={img.caption ?? ''} onChange={(e) => set('images', g.images.map((x: R, j: number) => (j === i ? { ...x, caption: e.target.value } : x)))} />
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={() => set('images', g.images.filter((_: R, j: number) => j !== i))}>Remove</Button>
          </div>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>Save guide</Button>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">{msg}</p>
    </form>
  );
}

function UpdatesTab({ faculties, departments, q, setQ }: { faculties: R[]; departments: R[] } & SearchProps) {
  const [rows, setRows] = useState<R[]>([]);
  const [guideRows, setGuideRows] = useState<R[]>([]);
  const [u, setU] = useState<R | null>(null);
  const [push, setPush] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmCount, setConfirmCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => { const r = await call('GET', 'data/announcements'); setRows(r.j.rows ?? []); }, []);
  useEffect(() => {
    load();
    call('GET', 'push').then((r) => setPushOn(!!r.j.configured));
    call('GET', 'data/guides').then((r) => setGuideRows(r.j.rows ?? []));
  }, [load]);

  async function save(sendPush: boolean) {
    if (!u) return;
    setSaving(true); setMsg('');
    const { created_at, ...b } = u;
    const r = await call('POST', 'data/announcements', { ...b, source_url: b.source_url || null, audience_faculties: b.audience_faculties ?? [], audience_departments: b.audience_departments ?? [], recommended_guides: b.recommended_guides ?? [] });
    if (!r.ok) { setSaving(false); return setMsg(r.j.error || 'Save failed.'); }
    let note = 'Update saved.';
    if (sendPush) {
      const p = await call('POST', 'push', { id: r.j.row?.id ?? u.id });
      note = p.ok
        ? `Update saved. Notification sent to ${p.j.sent} ${p.j.sent === 1 ? 'device' : 'devices'}.`
        : `Update saved, but the notification was not sent: ${p.j.error || 'unknown error'}`;
    }
    clearDraft('atlas-draft-update-' + (u.id || 'new')); setSaving(false); setU(null); setPush(false); setMsg(note); load();
  }

  if (u) {
    const set = (k: string, v: unknown) => setU({ ...u, [k]: v });
    const sendIt = push && !!u.active && !u.publish_at;
    const audience = 'all students';
    return (
      <>
        <form className="max-w-[760px] space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (!u.title.trim() || !u.body.trim()) return setMsg('Title and message are required.');
          if (!sendIt) return save(false);
          // Show how many devices will receive it before anything is sent.
          setSaving(true); setMsg('');
          const qs = new URLSearchParams({ faculties: (u.audience_faculties ?? []).join(','), departments: (u.audience_departments ?? []).join(',') }).toString();
          const c = await call('GET', 'push?' + qs);
          setSaving(false);
          if (!c.ok) return setMsg(c.j.error || 'Could not check how many devices will receive this.');
          setConfirmCount(c.j.count ?? 0); setConfirmOpen(true);
        }}>
          <h2 className="text-xl font-semibold">{u.id ? 'Edit update' : 'New update'}</h2>
          <DraftTools key={u.id || "new"} storageKey={"atlas-draft-update-" + (u.id || "new")} value={u} restore={setU} />
          <Field id="u-t" label="Title"><Input id="u-t" value={u.title} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field id="u-b" label="Message"><Textarea id="u-b" rows={4} value={u.body} onChange={(e) => set('body', e.target.value)} /></Field>
          <Field id="u-schedule" label="Schedule publication (your local time, optional)"><Input id="u-schedule" type="datetime-local" value={u.publish_at ? new Date(new Date(u.publish_at).getTime() - new Date(u.publish_at).getTimezoneOffset() * 60000).toISOString().slice(0,16) : ''} onChange={(e) => { setU({ ...u, publish_at: e.target.value ? new Date(e.target.value).toISOString() : null, active: e.target.value ? false : u.active }); setPush(false); }} /><p className="text-xs text-muted-foreground">Scheduled updates publish without an urgent push alert. Clear this to publish manually.</p></Field>
          <Field id="u-s" label="Official source URL (optional)"><Input id="u-s" type="url" value={u.source_url ?? ''} onChange={(e) => set('source_url', e.target.value)} /></Field>
          <GuidePicker id="u-rec" guides={guideRows} value={u.recommended_guides ?? []} onChange={(v) => set('recommended_guides', v)} />
          <div className="flex items-center gap-2">
            <Checkbox id="u-a" disabled={!!u.publish_at} checked={!!u.active && !u.publish_at} onCheckedChange={(v) => set('active', v === true)} />
            <Label htmlFor="u-a">Show on Updates page</Label>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Checkbox id="u-p" checked={sendIt} disabled={!pushOn || !u.active || !!u.publish_at} onCheckedChange={(v) => setPush(v === true)} aria-describedby="u-p-hint" />
              <Label htmlFor="u-p">Send as push notification</Label>
            </div>
            <p id="u-p-hint" className="text-xs text-muted-foreground">
              {!pushOn ? 'Push notifications are not set up yet. See docs/SETUP.md.'
                : !u.active ? 'Turn on "Show on Updates page" to send a notification.'
                : 'Off by default. You will see how many devices will receive it before anything is sent. Notices go to students who enabled this notification topic.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>{sendIt ? 'Save and send…' : 'Save update'}</Button>
            <Button type="button" variant="secondary" disabled={saving} onClick={() => { setU(null); setPush(false); setMsg(''); }}>Cancel</Button>
          </div>
          <p role="status" className="min-h-5 text-sm text-muted-foreground">{msg}</p>
        </form>
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirmCount ? `Send to ${confirmCount} ${confirmCount === 1 ? 'device' : 'devices'}?` : 'No devices to notify'}</AlertDialogTitle>
              <AlertDialogDescription>
                {confirmCount
                  ? `This saves the update and sends a notification to ${confirmCount} ${confirmCount === 1 ? 'device' : 'devices'} (${audience}). A notification can't be recalled.`
                  : `Nobody is subscribed for this audience (${audience}) yet. You can still save the update without sending.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => save(confirmCount > 0)}>{confirmCount ? 'Save and send' : 'Save without sending'}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    );
  }
  const audienceOf = (r: R) => audienceText(r, faculties, departments).replace('Everyone', 'everyone all students');
  const shownRows = rows.filter((r) => has(q, r.title, r.body, audienceOf(r), r.active ? 'showing' : 'hidden'));
  return (
    <div>
      <Button onClick={() => { setMsg(''); setPush(false); setU({ title: '', body: '', source_url: '', active: true, audience_faculties: [], audience_departments: [], recommended_guides: [] }); }}>New update</Button>
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">{msg}</p>
      <div className="mt-2"><SearchBar id="s-updates" label="Search updates" hint="Title, message or audience" value={q} onChange={setQ} shown={shownRows.length} /></div>
      {rows.length ? (
        <ul className="mt-2 space-y-3">
          {!shownRows.length && <p className="text-muted-foreground">No updates match your search.</p>}
          {shownRows.map((r) => (
            <Row key={r.id}>
              <div>
                <p className="font-medium">{r.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {fmt(r.created_at.slice(0, 10))} <NeutralBadge>{r.active ? 'Showing' : 'Hidden'}</NeutralBadge>
                  {r.recommended_guides?.length > 0 && <NeutralBadge>{r.recommended_guides.length} recommended {r.recommended_guides.length === 1 ? 'guide' : 'guides'}</NeutralBadge>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => { setMsg(''); setPush(false); setU({ ...r, audience_faculties: r.audience_faculties ?? [], audience_departments: r.audience_departments ?? [], recommended_guides: r.recommended_guides ?? [] }); }}>Edit</Button>
                <VisibilityButton table="announcements" id={r.id} visible={!!r.active} reload={load} />
                <Confirm title={`Delete "${r.title}"?`} onConfirm={async () => { await call('DELETE', 'data/announcements?key=' + r.id); load(); }}>
                  <Button size="sm" variant="ghost">Delete</Button>
                </Confirm>
              </div>
            </Row>
          ))}
        </ul>
      ) : <p className="mt-2 text-muted-foreground">No updates yet.</p>}
    </div>
  );
}

const selectCls = 'flex h-9 min-w-40 max-w-full rounded-md border border-input bg-card px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm';
type Blocked = { kind: 'faculty' | 'department'; id: string; name: string; error: string };

const ACTION: Record<string, string> = { create: 'Created', update: 'Updated', delete: 'Deleted', verify: 'Verified', approve: 'Approved or hid', import: 'Imported', upload: 'Uploaded' };

function HistoryTab({ q, setQ }: SearchProps) {
  const [rows, setRows] = useState<R[] | null>(null);
  const [who, setWho] = useState('');
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => { const r = await call('GET', 'data/audit_log'); setRows(r.j.rows ?? []); }, []);
  useEffect(() => { load(); }, [load]);
  if (!rows) return <p className="text-muted-foreground">Loading…</p>;
  const people = Array.from(new Set(rows.map((r) => r.actor as string))).sort();
  // The text search and the person filter work together: a row must pass both.
  const shown = rows.filter((r) => (!who || r.actor === who) && has(q, r.actor, ACTION[r.action] ?? r.action, r.action, r.table_name, r.target, r.summary));
  return (
    <div>
      <SearchBar id="s-history" label="Search history" hint="Person, action or item" value={q} onChange={setQ} shown={shown.length} />
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="h-who">Person</Label>
          <select id="h-who" value={who} onChange={(e) => setWho(e.target.value)} className="flex h-9 min-w-40 rounded-md border border-input bg-card px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm">
            <option value="">Everyone</option>
            {people.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <Button variant="secondary" size="sm" onClick={load}>Refresh</Button>
        <Confirm title="Clear all previous admin history? A record of this action will remain." onConfirm={async () => {
          setClearing(true); setError('');
          try { const r = await call('DELETE', 'data/audit_log?key=*'); if (!r.ok) setError(r.j.error || 'Clear failed.'); else { setWho(''); setQ(''); await load(); } }
          catch { setError('Could not clear history. Try again.'); } finally { setClearing(false); }
        }}><Button variant="secondary" size="sm" disabled={clearing || !rows.length}>{clearing ? 'Clearing…' : 'Clear all history'}</Button></Confirm>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Newest first. Shows the last 200 changes. Times are UTC.</p>
      {shown.length ? (
        <ul className="mt-4 space-y-2">
          {shown.map((r) => (
            <li key={r.id} className="rounded-xl border border-border bg-card px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="font-medium">{r.actor}</strong>
                <NeutralBadge>{ACTION[r.action] ?? r.action}</NeutralBadge>
                <span className="text-xs text-muted-foreground">{r.table_name}{r.target ? ` · ${r.target}` : ''}</span>
              </div>
              <p className="mt-1 text-sm">{r.summary}</p>
              <p className="mt-1 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString('en-GB', { timeZone: 'UTC' })} UTC</p>
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 text-muted-foreground">{!rows.length ? 'No changes recorded yet. If you expected some, re-run supabase.sql.' : q.trim() || who ? 'No changes match your search and filter.' : 'No changes recorded yet.'}</p>}
    </div>
  );
}

const KIND: Record<string, string> = {
  outdated: 'Outdated', incorrect: 'Incorrect', broken_link: 'Link not working', other: 'Other',
  ...Object.fromEntries(FEEDBACK_TYPES.map((t) => [t.id, t.label])),
};
const kindLabel = (r: R) => (r.type === 'general' ? (FEEDBACK_TYPES.find((t) => t.id === r.kind)?.label ?? r.kind) : (KIND[r.kind] ?? r.kind));

function ReportsTab({ q, setQ }: SearchProps) {
  const [showHidden, setShowHidden] = useState(false);
  const [rows, setRows] = useState<R[]>([]);
  const load = useCallback(async () => { const r = await call('GET', 'data/reports'); setRows((r.j.rows ?? []).sort((a: R, b: R) => Number(a.resolved) - Number(b.resolved))); }, []);
  useEffect(() => { load(); }, [load]);
  const shown = rows.filter((r) => !!r.hidden === showHidden && has(q, r.type === 'general' ? 'general feedback' : r.guide_slug, r.page, r.note, kindLabel(r), r.kind, r.resolved ? 'resolved' : 'open'));
  return (
    <div>
      <Button size="sm" variant="secondary" className="mb-3" onClick={() => setShowHidden(!showHidden)}>{showHidden ? "Back to visible reports" : "View hidden reports"}</Button>
      <SearchBar id="s-reports" label="Search reports" hint="Guide, note or type" value={q} onChange={setQ} shown={shown.length} />
      {!rows.length ? <p className="text-muted-foreground">No reports yet.</p> : !shown.length ? <p className="text-muted-foreground">No reports match your search.</p> : (
    <ul className="space-y-3">
      {shown.map((r) => (
        <li key={r.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <NeutralBadge>{r.resolved ? 'Resolved' : 'Open'}</NeutralBadge><NeutralBadge>{kindLabel(r)}</NeutralBadge>
            {r.type === 'general'
              ? <><NeutralBadge>General feedback</NeutralBadge>{r.page && <span className="text-sm text-muted-foreground">Page: {r.page}</span>}</>
              : <a href={`/guides/${r.guide_slug}`} target="_blank" rel="noreferrer" className="text-sm text-link underline underline-offset-4">{r.guide_slug}</a>}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString('en-GB', { timeZone: 'UTC' })}</p>
          {r.note && <p className="mt-2 whitespace-pre-wrap">{r.note}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant={r.resolved ? 'secondary' : 'default'} onClick={async () => { await call('PATCH', 'data/reports', { id: r.id, resolved: !r.resolved }); load(); }}>{r.resolved ? 'Reopen' : 'Mark resolved'}</Button>
            <InboxHide table="reports" id={r.id} hidden={!!r.hidden} reload={load} />
            <Confirm title="Delete this report?" onConfirm={async () => { await call('DELETE', 'data/reports?key=' + r.id); load(); }}><Button size="sm" variant="ghost">Delete</Button></Confirm>
          </div>
        </li>
      ))}
    </ul>
      )}
    </div>
  );
}

function SearchesTab({ onCreateGuide, q, setQ }: { onCreateGuide: (term: string) => void } & SearchProps) {
  const [showHidden, setShowHidden] = useState(false);
  const [rows, setRows] = useState<R[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(async () => { const r = await call('GET', 'data/search_misses'); setRows(r.j.rows ?? []); }, []);
  useEffect(() => { load(); }, [load]);
  const agg = Object.values(rows.filter((r) => !!r.hidden === showHidden).reduce((m: Record<string, { q: string; n: number }>, r) => { (m[r.q] ??= { q: r.q, n: 0 }).n++; return m; }, Object.create(null))).sort((a, b) => b.n - a.n);
  const shown = agg.filter((a) => has(q, a.q));
  return (
    <div>
      <Button size="sm" variant="secondary" className="mb-3" onClick={() => setShowHidden(!showHidden)}>{showHidden ? "Back to visible searches" : "View hidden searches"}</Button>
      <SearchBar id="s-searches" label="Search missed searches" hint="What students typed" value={q} onChange={setQ} shown={shown.length} />
      <p className="text-sm text-muted-foreground">What students searched for and did not find. You can click &ldquo;Create guide&rdquo; to draft a new guide immediately.</p>
      {error && <p role="alert" className="mt-3 text-sm text-expired-text">{error}</p>}
      {!shown.length && <p className="mt-4 text-muted-foreground">No missed searches match your search.</p>}
      <ul className="mt-4 space-y-2">
        {shown.map((a) => (
          <li key={a.q} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="font-medium">{a.q}</span>
              <NeutralBadge>{a.n} search{a.n === 1 ? '' : 'es'}</NeutralBadge>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => onCreateGuide(a.q)}>
                <Plus className="mr-1.5 size-3.5" /> Create guide
              </Button>
              <InboxHide table="search_misses" term={a.q} hidden={showHidden} reload={load} />
              <Confirm title={`Delete all missed searches for "${a.q}"?`} onConfirm={async () => {
                setError('');
                try {
                  const r = await call('DELETE', 'data/search_misses?term=' + encodeURIComponent(a.q));
                  if (!r.ok) { setError(r.j.error || 'Could not delete this search. Try again.'); return; }
                  await load();
                } catch { setError('Could not delete this search. Try again.'); }
              }}><Button size="sm" variant="ghost" aria-label={`Delete search: ${a.q}`}>Delete</Button></Confirm>
            </div>
          </li>
        ))}
      </ul>
      <Confirm title="Clear all missed searches?" onConfirm={async () => { await call('DELETE', 'data/search_misses?key=*'); load(); }}><Button className="mt-4" variant="secondary" size="sm">Clear all</Button></Confirm>
    </div>
  );
}
