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

// Multi-select for departments. Empty means the item is shown to everyone.
function DepartmentSelect({ id, departments, value, onChange }: { id: string; departments: R[]; value: string[]; onChange: (v: string[]) => void }) {
  const faculties = Array.from(new Set(departments.map((d) => d.faculty as string)));
  const toggle = (dept: string, on: boolean) => onChange(on ? [...value, dept] : value.filter((x) => x !== dept));
  return (
    <fieldset className="space-y-2 rounded-xl border border-border p-4">
      <legend className="px-1 text-sm font-medium">Departments</legend>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">Leave empty to show to everyone.</p>
      {departments.length ? (
        <div aria-describedby={`${id}-hint`} className="max-h-56 space-y-3 overflow-y-auto">
          {faculties.map((f) => (
            <div key={f || 'none'}>
              {f && <p className="mb-1 text-xs font-medium text-muted-foreground">{f}</p>}
              <div className="grid gap-1.5 sm:grid-cols-2">
                {departments.filter((d) => d.faculty === f).map((d) => (
                  <div key={d.id} className="flex items-center gap-2">
                    <Checkbox id={`${id}-${d.id}`} checked={value.includes(d.id)} onCheckedChange={(v) => toggle(d.id, v === true)} />
                    <Label htmlFor={`${id}-${d.id}`} className="font-normal">{d.name}</Label>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : <p className="text-sm text-muted-foreground">No departments yet. Add them in the Departments tab.</p>}
    </fieldset>
  );
}

export default function AdminApp() {
  const [st, setSt] = useState<{ admin: boolean; user: string | null; configured: boolean } | null>(null);
  const [tab, setTab] = useState('comments');
  const [prefillGuide, setPrefillGuide] = useState<string | null>(null);
  const [comments, setComments] = useState<R[]>([]);
  const [departments, setDepartments] = useState<R[]>([]);
  const loadComments = useCallback(async () => { const r = await call('GET', 'data/comments'); setComments(r.j.rows ?? []); }, []);
  const loadDepartments = useCallback(async () => { const r = await call('GET', 'data/departments'); setDepartments(r.j.rows ?? []); }, []);
  useEffect(() => { call('GET', 'auth').then((r) => setSt(r.j as any)); }, []);
  useEffect(() => { if (st?.admin) { loadComments(); loadDepartments(); } }, [st?.admin, loadComments, loadDepartments]);

  if (!st) return <p className="text-muted-foreground">Loading…</p>;
  if (!st.configured) return <p>Admin is not set up. Add SUPABASE_URL, SUPABASE_SERVICE_KEY, IP_SALT and ADMIN_USERS (or ADMIN_PASSWORD) to your environment variables, then redeploy.</p>;
  if (!st.admin) return <SignIn onDone={(user) => setSt({ ...st, admin: true, user })} />;
  const pending = comments.filter((c) => !c.approved).length;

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
            <TabsTrigger value="departments">Departments</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
            <TabsTrigger value="searches">Searches</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="comments" className="mt-6"><CommentsTab comments={comments} reload={loadComments} /></TabsContent>
        <TabsContent value="guides" className="mt-6">
          <GuidesTab departments={departments} prefillTitle={prefillGuide} onClearPrefill={() => setPrefillGuide(null)} />
        </TabsContent>
        <TabsContent value="updates" className="mt-6"><UpdatesTab departments={departments} /></TabsContent>
        <TabsContent value="departments" className="mt-6"><DepartmentsTab rows={departments} reload={loadDepartments} /></TabsContent>
        <TabsContent value="reports" className="mt-6"><ReportsTab /></TabsContent>
        <TabsContent value="searches" className="mt-6"><SearchesTab onCreateGuide={handleCreateFromSearch} /></TabsContent>
        <TabsContent value="history" className="mt-6"><HistoryTab /></TabsContent>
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

const emptyGuide: R = { slug: '', title: '', category: '', summary: '', steps: '', mistakes: '', images: [], source_title: '', source_owner: 'UNILESA', source_url: '', last_verified: null, published: true, key_facts: '', troubleshooting: '', related: '', valid_until: null, departments: [] };

const toForm = (r: R): R => ({
  ...r, steps: (r.steps ?? []).join('\n'), mistakes: (r.mistakes ?? []).join('\n'), images: r.images ?? [],
  key_facts: (r.key_facts ?? []).map((f: R) => `${f.label}: ${f.value}`).join('\n'),
  troubleshooting: (r.troubleshooting ?? []).map((t: R) => `${t.q} | ${t.a}`).join('\n'),
  related: (r.related ?? []).join(', '), valid_until: r.valid_until ?? null, departments: r.departments ?? [],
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

function GuidesTab({ departments, prefillTitle, onClearPrefill }: { departments: R[]; prefillTitle?: string | null; onClearPrefill?: () => void }) {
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
    return <GuideEditor departments={departments} initial={editing.row} isNew={editing.isNew} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); setMsg('Guide saved.'); load(); }} />;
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
                  {r.departments?.length > 0 && <NeutralBadge>{r.departments.length} {r.departments.length === 1 ? 'department' : 'departments'}</NeutralBadge>}
                </div>
                {r.last_verified && r.verified_by && <p className="mt-1 text-xs text-muted-foreground">Last verified by {r.verified_by} on {fmt(r.last_verified)}</p>}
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

function GuideEditor({ departments, initial, isNew, onDone, onCancel }: { departments: R[]; initial: R; isNew: boolean; onDone: () => void; onCancel: () => void }) {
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
      <DepartmentSelect id="g-dept" departments={departments} value={g.departments ?? []} onChange={(v) => set('departments', v)} />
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

function UpdatesTab({ departments }: { departments: R[] }) {
  const [rows, setRows] = useState<R[]>([]);
  const [u, setU] = useState<R | null>(null);
  const [push, setPush] = useState(false);
  const [pushOn, setPushOn] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmCount, setConfirmCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => { const r = await call('GET', 'data/announcements'); setRows(r.j.rows ?? []); }, []);
  useEffect(() => { load(); call('GET', 'push').then((r) => setPushOn(!!r.j.configured)); }, [load]);

  async function save(sendPush: boolean) {
    if (!u) return;
    setSaving(true); setMsg('');
    const { created_at, ...b } = u;
    const r = await call('POST', 'data/announcements', { ...b, source_url: b.source_url || null, departments: b.departments ?? [] });
    if (!r.ok) { setSaving(false); return setMsg(r.j.error || 'Save failed.'); }
    let note = 'Update saved.';
    if (sendPush) {
      const p = await call('POST', 'push', { id: r.j.row?.id ?? u.id });
      note = p.ok
        ? `Update saved. Notification sent to ${p.j.sent} ${p.j.sent === 1 ? 'device' : 'devices'}.`
        : `Update saved, but the notification was not sent: ${p.j.error || 'unknown error'}`;
    }
    setSaving(false); setU(null); setPush(false); setMsg(note); load();
  }

  if (u) {
    const set = (k: string, v: unknown) => setU({ ...u, [k]: v });
    const sendIt = push && !!u.active;
    const names = (u.departments ?? []).map((id: string) => departments.find((d) => d.id === id)?.name ?? id);
    const audience = names.length ? names.join(', ') : 'all students';
    return (
      <>
        <form className="max-w-[760px] space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          if (!u.title.trim() || !u.body.trim()) return setMsg('Title and message are required.');
          if (!sendIt) return save(false);
          // Show how many devices will receive it before anything is sent.
          setSaving(true); setMsg('');
          const q = (u.departments ?? []).join(',');
          const c = await call('GET', 'push' + (q ? `?departments=${encodeURIComponent(q)}` : ''));
          setSaving(false);
          if (!c.ok) return setMsg(c.j.error || 'Could not check how many devices will receive this.');
          setConfirmCount(c.j.count ?? 0); setConfirmOpen(true);
        }}>
          <h2 className="text-xl font-semibold">{u.id ? 'Edit update' : 'New update'}</h2>
          <Field id="u-t" label="Title"><Input id="u-t" value={u.title} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field id="u-b" label="Message"><Textarea id="u-b" rows={4} value={u.body} onChange={(e) => set('body', e.target.value)} /></Field>
          <Field id="u-s" label="Official source URL (optional)"><Input id="u-s" type="url" value={u.source_url ?? ''} onChange={(e) => set('source_url', e.target.value)} /></Field>
          <DepartmentSelect id="u-dept" departments={departments} value={u.departments ?? []} onChange={(v) => set('departments', v)} />
          <div className="flex items-center gap-2">
            <Checkbox id="u-a" checked={!!u.active} onCheckedChange={(v) => set('active', v === true)} />
            <Label htmlFor="u-a">Show on Updates page</Label>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Checkbox id="u-p" checked={sendIt} disabled={!pushOn || !u.active} onCheckedChange={(v) => setPush(v === true)} aria-describedby="u-p-hint" />
              <Label htmlFor="u-p">Send as push notification</Label>
            </div>
            <p id="u-p-hint" className="text-xs text-muted-foreground">
              {!pushOn ? 'Push notifications are not set up yet. See SETUP.md.'
                : !u.active ? 'Turn on "Show on Updates page" to send a notification.'
                : 'Off by default. You will see how many devices will receive it before anything is sent. Students who have not chosen a department only receive notices for everyone.'}
            </p>
          </div>
          <div className="flex gap-2">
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
  return (
    <div>
      <Button onClick={() => { setMsg(''); setPush(false); setU({ title: '', body: '', source_url: '', active: true, departments: [] }); }}>New update</Button>
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">{msg}</p>
      {rows.length ? (
        <ul className="mt-2 space-y-3">
          {rows.map((r) => (
            <Row key={r.id}>
              <div>
                <p className="font-medium">{r.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {fmt(r.created_at.slice(0, 10))} <NeutralBadge>{r.active ? 'Showing' : 'Hidden'}</NeutralBadge>
                  {r.departments?.length > 0 && <NeutralBadge>{r.departments.length} {r.departments.length === 1 ? 'department' : 'departments'}</NeutralBadge>}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => { setMsg(''); setPush(false); setU({ ...r, departments: r.departments ?? [] }); }}>Edit</Button>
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

function DepartmentsTab({ rows, reload }: { rows: R[]; reload: () => void }) {
  const [d, setD] = useState<R | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  // Set when a department is still used by guides or updates and the editor must confirm a forced delete.
  const [force, setForce] = useState<{ id: string; name: string; guides: number; updates: number; becomePublic: number } | null>(null);
  const faculties = Array.from(new Set(rows.map((r) => r.faculty as string)));

  if (d) {
    return (
      <form className="max-w-[760px] space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const name = d.name.trim();
        const id = d.isNew ? slugify(name).slice(0, 60) : d.id;
        if (!name) return setMsg('Department name is required.');
        if (!id) return setMsg('Use letters or numbers in the name.');
        if (d.isNew && rows.some((x) => x.id === id)) return setMsg('A department with this name already exists.');
        setSaving(true);
        const r = await call('POST', 'data/departments', { id, name, faculty: d.faculty.trim() });
        setSaving(false);
        if (!r.ok) return setMsg(r.j.error || 'Save failed.');
        setD(null); setMsg('Department saved.'); reload();
      }}>
        <h2 className="text-xl font-semibold">{d.isNew ? 'New department' : 'Edit department'}</h2>
        <Field id="d-n" label="Department name"><Input id="d-n" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></Field>
        <Field id="d-f" label="Faculty">
          <Input id="d-f" list="d-faculties" value={d.faculty} onChange={(e) => setD({ ...d, faculty: e.target.value })} />
          <datalist id="d-faculties">{faculties.filter(Boolean).map((f) => <option key={f} value={f} />)}</datalist>
        </Field>
        <div className="flex gap-2">
          <Button type="submit" disabled={saving}>Save department</Button>
          <Button type="button" variant="secondary" disabled={saving} onClick={() => { setD(null); setMsg(''); }}>Cancel</Button>
        </div>
        <p role="status" className="min-h-5 text-sm text-muted-foreground">{msg}</p>
      </form>
    );
  }
  return (
    <div>
      <p className="max-w-2xl text-sm text-muted-foreground">Students can pick their department to see guides and updates meant for them first. If guides or updates still use a department you will be asked to confirm before it is deleted and removed from them.</p>
      <AlertDialog open={!!force} onOpenChange={(o) => { if (!o) setForce(null); }}>
        <AlertDialogContent role="alertdialog" id="dept-force-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{force?.name}&rdquo; anyway?</AlertDialogTitle>
            <AlertDialogDescription>
              {force && [force.guides && `${force.guides} ${force.guides === 1 ? 'guide' : 'guides'}`, force.updates && `${force.updates} ${force.updates === 1 ? 'update' : 'updates'}`].filter(Boolean).join(' and ')} use this department. It will be removed from {force && force.guides + force.updates === 1 ? 'it' : 'them'}.
              {force && force.becomePublic > 0 && <> {force.becomePublic} {force.becomePublic === 1 ? 'item has' : 'items have'} no other department, so {force.becomePublic === 1 ? 'it' : 'they'} will show to all students.</>} This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-expired-text text-primary-foreground hover:bg-expired-text/85" onClick={async () => {
              if (!force) return;
              const x = await call('DELETE', 'data/departments?force=1&key=' + encodeURIComponent(force.id));
              setForce(null);
              setMsg(x.ok ? 'Department deleted and removed from the guides and updates that used it.' : x.j.error || 'Delete failed.');
              reload();
            }}>Delete anyway</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Button className="mt-4" onClick={() => { setMsg(''); setD({ name: '', faculty: '', isNew: true }); }}><Plus className="mr-1.5 size-4" /> New department</Button>
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">{msg}</p>
      {rows.length ? (
        <div className="mt-2 space-y-6">
          {faculties.map((f) => (
            <section key={f || 'none'} aria-label={f || 'No faculty'}>
              <h3 className="mb-2 text-sm font-medium text-muted-foreground">{f || 'No faculty'}</h3>
              <ul className="space-y-3">
                {rows.filter((r) => r.faculty === f).map((r) => (
                  <Row key={r.id}>
                    <div>
                      <p className="font-medium">{r.name}</p>
                      <p className="text-xs font-mono text-muted-foreground/80">{r.id}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" onClick={() => { setMsg(''); setD({ ...r, isNew: false }); }}>Edit</Button>
                      <Confirm title={`Delete "${r.name}"?`} onConfirm={async () => {
                        const x = await call('DELETE', 'data/departments?key=' + encodeURIComponent(r.id));
                        if (x.status === 409 && x.j.inUse) { setForce({ id: r.id, name: r.name, ...x.j.inUse }); return; }
                        setMsg(x.ok ? 'Department deleted.' : x.j.error || 'Delete failed.'); reload();
                      }}>
                        <Button size="sm" variant="ghost">Delete</Button>
                      </Confirm>
                    </div>
                  </Row>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : <p className="mt-2 text-muted-foreground">No departments yet.</p>}
    </div>
  );
}

const ACTION: Record<string, string> = { create: 'Created', update: 'Updated', delete: 'Deleted', verify: 'Verified', approve: 'Approved or hid', import: 'Imported', upload: 'Uploaded' };

function HistoryTab() {
  const [rows, setRows] = useState<R[] | null>(null);
  const [who, setWho] = useState('');
  const load = useCallback(async () => { const r = await call('GET', 'data/audit_log'); setRows(r.j.rows ?? []); }, []);
  useEffect(() => { load(); }, [load]);
  if (!rows) return <p className="text-muted-foreground">Loading…</p>;
  const people = Array.from(new Set(rows.map((r) => r.actor as string))).sort();
  const shown = who ? rows.filter((r) => r.actor === who) : rows;
  return (
    <div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="h-who">Person</Label>
          <select id="h-who" value={who} onChange={(e) => setWho(e.target.value)} className="flex h-9 min-w-40 rounded-md border border-input bg-card px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm">
            <option value="">Everyone</option>
            {people.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <Button variant="secondary" size="sm" onClick={load}>Refresh</Button>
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
      ) : <p className="mt-4 text-muted-foreground">{rows.length ? 'No changes by this person yet.' : 'No changes recorded yet. If you expected some, re-run supabase.sql.'}</p>}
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
