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
import { daysLeft, fmt, statusOf } from '@/lib/status';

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

function SignIn({ onDone }: { onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="mx-auto mt-10 max-w-sm rounded-xl border border-border bg-card p-6">
      <h1 className="text-xl font-semibold">Admin sign in</h1>
      <form className="mt-4 space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        const r = await call('POST', 'auth', { password: pw });
        setBusy(false);
        r.ok ? onDone() : setErr(r.j.error || 'Wrong password.');
      }}>
        <Label htmlFor="pw">Password</Label>
        <Input id="pw" type="password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} aria-invalid={!!err} />
        <p role="status" className="min-h-5 text-sm text-expired-text">{err}</p>
        <Button type="submit" className="w-full" disabled={busy}>Sign in</Button>
      </form>
    </div>
  );
}

export default function AdminApp() {
  const [st, setSt] = useState<{ admin: boolean; configured: boolean } | null>(null);
  const [tab, setTab] = useState('comments');
  const [prefillGuide, setPrefillGuide] = useState<string | null>(null);
  const [comments, setComments] = useState<R[]>([]);
  const loadComments = useCallback(async () => { const r = await call('GET', 'data/comments'); setComments(r.j.rows ?? []); }, []);
  useEffect(() => { call('GET', 'auth').then((r) => setSt(r.j as any)); }, []);
  useEffect(() => { if (st?.admin) loadComments(); }, [st?.admin, loadComments]);

  if (!st) return <p className="text-muted-foreground">Loading…</p>;
  if (!st.configured) return <p>Admin is not set up. Add SUPABASE_URL, SUPABASE_SERVICE_KEY and ADMIN_PASSWORD to your environment variables, then redeploy.</p>;
  if (!st.admin) return <SignIn onDone={() => setSt({ ...st, admin: true })} />;
  const pending = comments.filter((c) => !c.approved).length;

  const handleCreateFromSearch = (term: string) => {
    setPrefillGuide(term);
    setTab('guides');
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
        <Button variant="secondary" size="sm" onClick={async () => { await call('DELETE', 'auth'); setSt({ ...st, admin: false }); }}>Sign out</Button>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="mt-6">
        <TabsList>
          <TabsTrigger value="comments" className="gap-2">
            Comments {pending > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground" aria-label={`${pending} pending`}>{pending}</span>}
          </TabsTrigger>
          <TabsTrigger value="guides">Guides</TabsTrigger>
          <TabsTrigger value="updates">Updates</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="searches">Searches</TabsTrigger>
        </TabsList>
        <TabsContent value="comments" className="mt-6"><CommentsTab comments={comments} reload={loadComments} /></TabsContent>
        <TabsContent value="guides" className="mt-6">
          <GuidesTab prefillTitle={prefillGuide} onClearPrefill={() => setPrefillGuide(null)} />
        </TabsContent>
        <TabsContent value="updates" className="mt-6"><UpdatesTab /></TabsContent>
        <TabsContent value="reports" className="mt-6"><ReportsTab /></TabsContent>
        <TabsContent value="searches" className="mt-6"><SearchesTab onCreateGuide={handleCreateFromSearch} /></TabsContent>
      </Tabs>
    </>
  );
}

function CommentsTab({ comments, reload }: { comments: R[]; reload: () => void }) {
  const [filter, setFilter] = useState('');
  const sorted = [...comments]
    .filter((c) => !filter.trim() || `${c.guide_slug} ${c.body} ${c.ai_verdict || ''}`.toLowerCase().includes(filter.toLowerCase().trim()))
    .sort((a, b) => Number(a.approved) - Number(b.approved) || b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 max-w-sm">
        <Input
          placeholder="Filter comments by slug or text..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-9 bg-card"
        />
        {filter && <Button variant="ghost" size="sm" onClick={() => setFilter('')}>Clear</Button>}
      </div>
      {!sorted.length ? (
        <p className="text-muted-foreground">{filter ? 'No comments match your filter.' : 'No comments yet.'}</p>
      ) : (
        <ul className="space-y-3">
          {sorted.map((c) => (
            <li key={c.id} className="hover-lift rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                {c.approved
                  ? <span className="inline-flex items-center rounded-full border border-verified-border bg-verified-bg px-2.5 py-0.5 text-xs font-medium text-verified-text">Approved</span>
                  : <NeutralBadge>Pending</NeutralBadge>}
                {c.ai_verdict && <NeutralBadge>AI: {c.ai_verdict}</NeutralBadge>}
                {c.ai_reason && <span className="text-sm text-muted-foreground">{c.ai_reason}</span>}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{c.guide_slug} · {new Date(c.created_at).toLocaleString('en-GB', { timeZone: 'UTC' })}</p>
              <p className="mt-2 whitespace-pre-wrap">{c.body}</p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant={c.approved ? 'secondary' : 'default'} onClick={async () => { await call('PATCH', 'data/comments', { id: c.id, approved: !c.approved }); reload(); }}>
                  {c.approved ? 'Hide' : 'Approve'}
                </Button>
                <Confirm title="Delete this comment?" onConfirm={async () => { await call('DELETE', 'data/comments?key=' + c.id); reload(); }}>
                  <Button size="sm" variant="ghost">Delete</Button>
                </Confirm>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const emptyGuide: R = { slug: '', title: '', category: '', summary: '', steps: '', mistakes: '', images: [], source_title: '', source_owner: 'UNILESA', source_url: '', last_verified: null, published: true, key_facts: '', troubleshooting: '', related: '', valid_until: null };

const toForm = (r: R): R => ({
  ...r, steps: (r.steps ?? []).join('\n'), mistakes: (r.mistakes ?? []).join('\n'), images: r.images ?? [],
  key_facts: (r.key_facts ?? []).map((f: R) => `${f.label}: ${f.value}`).join('\n'),
  troubleshooting: (r.troubleshooting ?? []).map((t: R) => `${t.q} | ${t.a}`).join('\n'),
  related: (r.related ?? []).join(', '), valid_until: r.valid_until ?? null,
});
const split = (l: string, d: string) => { const i = l.indexOf(d); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; };
const fromForm = (g: R): R => ({
  ...g, slug: slugify(g.slug), steps: lines(g.steps), mistakes: lines(g.mistakes), last_verified: g.last_verified || null, valid_until: g.valid_until || null,
  key_facts: lines(g.key_facts).filter((l) => l.includes(':')).map((l) => split(l, ':')).filter(([a, b]) => a && b).map(([label, value]) => ({ label, value })),
  troubleshooting: lines(g.troubleshooting).filter((l) => l.includes('|')).map((l) => split(l, '|')).filter(([a, b]) => a && b).map(([q, a]) => ({ q, a })),
  related: g.related.split(',').map((x: string) => x.trim()).filter(Boolean),
});

function attention(r: R): string | null {
  if (!r.published || (r.valid_until && r.valid_until < today())) return null;
  if (r.link_ok === false) return 'Official link is not working';
  if (!r.last_verified) return 'Never verified';
  const left = daysLeft(r.last_verified);
  if (left !== null && left < 0) return 'Expired: not re-verified in over 90 days';
  if (left !== null && left <= 14) return `Expires in ${left} day${left === 1 ? '' : 's'}`;
  return null;
}

function GuidesTab({ prefillTitle, onClearPrefill }: { prefillTitle?: string | null; onClearPrefill?: () => void }) {
  const [rows, setRows] = useState<R[]>([]);
  const [editing, setEditing] = useState<{ row: R; isNew: boolean } | null>(null);
  const [filter, setFilter] = useState('');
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
    return <GuideEditor initial={editing.row} isNew={editing.isNew} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); setMsg('Guide saved.'); load(); }} />;
  }

  const needs = rows.map((r) => ({ r, why: attention(r) })).filter((x) => x.why);
  const filteredRows = rows.filter((r) =>
    !filter.trim() || `${r.title} ${r.slug} ${r.category}`.toLowerCase().includes(filter.toLowerCase().trim())
  );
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
        {rows.length > 0 && (
          <div className="w-full sm:w-64">
            <Input
              placeholder="Search guides by title or slug..."
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="h-9 bg-card"
            />
          </div>
        )}
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">{msg}</p>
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
                  {r.published ? <StatusBadge status={statusOf(r.last_verified, r.valid_until)} /> : <NeutralBadge>Draft</NeutralBadge>}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => edit(r)}>Edit</Button>
                <Confirm title={`Delete "${r.title}"?`} onConfirm={async () => { await call('DELETE', 'data/guides?key=' + r.slug); load(); }}>
                  <Button size="sm" variant="ghost">Delete</Button>
                </Confirm>
              </div>
            </Row>
          ))}
          {!filteredRows.length && <p className="text-muted-foreground">No guides match your filter.</p>}
        </ul>
      ) : (
        <p className="mt-2 rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          No guides in the database yet. The public site shows the starter guides until you add or import guides here.
        </p>
      )}
    </div>
  );
}

function GuideEditor({ initial, isNew, onDone, onCancel }: { initial: R; isNew: boolean; onDone: () => void; onCancel: () => void }) {
  const [g, setG] = useState<R>(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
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
    r.ok ? onDone() : setMsg(r.j.error || 'Save failed.');
  }

  return (
    <form onSubmit={save} className="max-w-[760px] space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">{isNew ? 'New guide' : 'Edit guide'}</h2>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
      <Field id="g-title" label="Title"><Input id="g-title" value={g.title} onChange={(e) => { set('title', e.target.value); if (isNew) set('slug', slugify(e.target.value)); }} /></Field>
      <Field id="g-slug" label="Slug"><Input id="g-slug" value={g.slug} readOnly={!isNew} onChange={(e) => set('slug', slugify(e.target.value))} className="read-only:bg-muted" /></Field>
      <Field id="g-cat" label="Category"><Input id="g-cat" value={g.category} onChange={(e) => set('category', e.target.value)} /></Field>
      <Field id="g-sum" label="Summary"><Textarea id="g-sum" rows={2} value={g.summary} onChange={(e) => set('summary', e.target.value)} /></Field>
      <Field id="g-kf" label="At a glance (one per line, Label: value)"><Textarea id="g-kf" rows={3} placeholder={'Opens: Friday, 6 November, 10:00 a.m.\nWho: Fresh and returning students'} value={g.key_facts} onChange={(e) => set('key_facts', e.target.value)} /></Field>
      <Field id="g-steps" label="Steps (one per line)"><Textarea id="g-steps" rows={5} value={g.steps} onChange={(e) => set('steps', e.target.value)} /></Field>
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
      <Field id="g-lv" label="Last verified">
        <div className="flex gap-2">
          <Input id="g-lv" type="date" value={g.last_verified ?? ''} onChange={(e) => set('last_verified', e.target.value || null)} className="max-w-48" />
          <Button type="button" variant="secondary" onClick={() => set('last_verified', today())}>Verified today</Button>
        </div>
      </Field>
      <div className="flex items-center gap-2">
        <Checkbox id="g-pub" checked={!!g.published} onCheckedChange={(v) => set('published', v === true)} />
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
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>Save guide</Button>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
      </div>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">{msg}</p>
    </form>
  );
}

function UpdatesTab() {
  const [rows, setRows] = useState<R[]>([]);
  const [u, setU] = useState<R | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => { const r = await call('GET', 'data/announcements'); setRows(r.j.rows ?? []); }, []);
  useEffect(() => { load(); }, [load]);

  if (u) {
    const set = (k: string, v: unknown) => setU({ ...u, [k]: v });
    return (
      <form className="max-w-[760px] space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        if (!u.title.trim() || !u.body.trim()) return setMsg('Title and message are required.');
        setSaving(true);
        const { created_at, ...b } = u;
        const r = await call('POST', 'data/announcements', { ...b, source_url: b.source_url || null });
        setSaving(false);
        if (!r.ok) return setMsg(r.j.error || 'Save failed.');
        setU(null); setMsg('Update saved.'); load();
      }}>
        <h2 className="text-xl font-semibold">{u.id ? 'Edit update' : 'New update'}</h2>
        <Field id="u-t" label="Title"><Input id="u-t" value={u.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field id="u-b" label="Message"><Textarea id="u-b" rows={4} value={u.body} onChange={(e) => set('body', e.target.value)} /></Field>
        <Field id="u-s" label="Official source URL (optional)"><Input id="u-s" type="url" value={u.source_url ?? ''} onChange={(e) => set('source_url', e.target.value)} /></Field>
        <div className="flex items-center gap-2">
          <Checkbox id="u-a" checked={!!u.active} onCheckedChange={(v) => set('active', v === true)} />
          <Label htmlFor="u-a">Show on Updates page</Label>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={saving}>Save update</Button>
          <Button type="button" variant="secondary" disabled={saving} onClick={() => { setU(null); setMsg(''); }}>Cancel</Button>
        </div>
        <p role="status" className="min-h-5 text-sm text-muted-foreground">{msg}</p>
      </form>
    );
  }
  return (
    <div>
      <Button onClick={() => { setMsg(''); setU({ title: '', body: '', source_url: '', active: true }); }}>New update</Button>
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">{msg}</p>
      {rows.length ? (
        <ul className="mt-2 space-y-3">
          {rows.map((r) => (
            <Row key={r.id}>
              <div>
                <p className="font-medium">{r.title}</p>
                <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">{fmt(r.created_at.slice(0, 10))} <NeutralBadge>{r.active ? 'Showing' : 'Hidden'}</NeutralBadge></div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => { setMsg(''); setU(r); }}>Edit</Button>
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

const KIND: Record<string, string> = { outdated: 'Outdated', incorrect: 'Incorrect', broken_link: 'Link not working', other: 'Other' };

function ReportsTab() {
  const [rows, setRows] = useState<R[]>([]);
  const load = useCallback(async () => { const r = await call('GET', 'data/reports'); setRows((r.j.rows ?? []).sort((a: R, b: R) => Number(a.resolved) - Number(b.resolved))); }, []);
  useEffect(() => { load(); }, [load]);
  if (!rows.length) return <p className="text-muted-foreground">No reports yet.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <NeutralBadge>{r.resolved ? 'Resolved' : 'Open'}</NeutralBadge><NeutralBadge>{KIND[r.kind] ?? r.kind}</NeutralBadge>
            <a href={`/guides/${r.guide_slug}`} target="_blank" rel="noreferrer" className="text-sm text-link underline underline-offset-4">{r.guide_slug}</a>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString('en-GB', { timeZone: 'UTC' })}</p>
          {r.note && <p className="mt-2 whitespace-pre-wrap">{r.note}</p>}
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant={r.resolved ? 'secondary' : 'default'} onClick={async () => { await call('PATCH', 'data/reports', { id: r.id, resolved: !r.resolved }); load(); }}>{r.resolved ? 'Reopen' : 'Mark resolved'}</Button>
            <Confirm title="Delete this report?" onConfirm={async () => { await call('DELETE', 'data/reports?key=' + r.id); load(); }}><Button size="sm" variant="ghost">Delete</Button></Confirm>
          </div>
        </li>
      ))}
    </ul>
  );
}

function SearchesTab({ onCreateGuide }: { onCreateGuide: (term: string) => void }) {
  const [rows, setRows] = useState<R[]>([]);
  const load = useCallback(async () => { const r = await call('GET', 'data/search_misses'); setRows(r.j.rows ?? []); }, []);
  useEffect(() => { load(); }, [load]);
  const agg = Object.values(rows.reduce((m: Record<string, { q: string; n: number }>, r) => { (m[r.q] ??= { q: r.q, n: 0 }).n++; return m; }, {})).sort((a, b) => b.n - a.n);
  if (!agg.length) return <p className="text-muted-foreground">No missed searches yet. Searches that find no guide will appear here.</p>;
  return (
    <div>
      <p className="text-sm text-muted-foreground">What students searched for and did not find. You can click &ldquo;Create guide&rdquo; to draft a new guide immediately.</p>
      <ul className="mt-4 space-y-2">
        {agg.map((a) => (
          <li key={a.q} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="font-medium">{a.q}</span>
              <NeutralBadge>{a.n} search{a.n === 1 ? '' : 'es'}</NeutralBadge>
            </div>
            <Button size="sm" variant="secondary" onClick={() => onCreateGuide(a.q)}>
              <Plus className="mr-1.5 size-3.5" /> Create guide
            </Button>
          </li>
        ))}
      </ul>
      <Confirm title="Clear all missed searches?" onConfirm={async () => { await call('DELETE', 'data/search_misses?key=*'); load(); }}><Button className="mt-4" variant="secondary" size="sm">Clear all</Button></Confirm>
    </div>
  );
}
