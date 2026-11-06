import { revalidatePath, revalidateTag } from 'next/cache';
import { adminRead, adminWrite, type AuditEntry } from '@/lib/admin-route';
import { DEPT_RE, cleanDepartmentIds, departmentUsage, withoutDepartment } from '@/lib/department';
import { sb } from '@/lib/db';

type R = Record<string, any>;
type P = { table: string };
type Method = 'post' | 'patch' | 'delete';

// What each table allows. Anything not listed here cannot be touched through this route.
const T: Record<string, { order: string; key: string; fields: string[]; can: Method[]; limit?: number; cols: string; noun: string; label: (r: R) => string }> = {
  comments: { order: 'created_at.desc', key: 'id', fields: ['approved'], can: ['patch', 'delete'], cols: 'id,guide_slug', noun: 'comment', label: (r) => `on ${r.guide_slug}` },
  guides: {
    order: 'updated_at.desc', key: 'slug', can: ['post', 'delete'], cols: 'slug,title', noun: 'guide', label: (r) => `"${r.title}"`,
    fields: ['slug', 'title', 'category', 'summary', 'steps', 'mistakes', 'images', 'source_title', 'source_owner', 'source_url', 'last_verified', 'published', 'key_facts', 'troubleshooting', 'related', 'valid_until', 'departments'],
  },
  reports: { order: 'created_at.desc', key: 'id', fields: ['resolved'], can: ['patch', 'delete'], cols: 'id,guide_slug', noun: 'report', label: (r) => `on ${r.guide_slug}` },
  search_misses: { order: 'created_at.desc', key: 'id', fields: [], can: ['delete'], cols: 'id', noun: 'missed search', label: () => '' },
  announcements: { order: 'created_at.desc', key: 'id', fields: ['id', 'title', 'body', 'source_url', 'active', 'departments'], can: ['post', 'delete'], cols: 'id,title', noun: 'update', label: (r) => `"${r.title}"` },
  departments: { order: 'faculty.asc,name.asc', key: 'id', fields: ['id', 'name', 'faculty'], can: ['post', 'delete'], cols: 'id,name', noun: 'department', label: (r) => `"${r.name}"` },
  audit_log: { order: 'created_at.desc', key: 'id', fields: [], can: [], limit: 200, cols: 'id', noun: 'entry', label: () => '' },
};

const enc = encodeURIComponent;
const pick = (o: R, f: string[]) => Object.fromEntries(f.filter((k) => k in o).map((k) => [k, o[k]]));
const no = (error: string, status: number) => ({ response: Response.json({ error }, { status }), audit: null });
const err = (error: string, status: number) => Response.json({ error }, { status });
// Stable, key-sorted JSON so jsonb column ordering never looks like a change.
const norm = (v: unknown): string => JSON.stringify(v ?? null, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
const same = (a: unknown, b: unknown) => norm(a) === norm(b);

function invalidateTableCache(table: string) {
  try {
    if (table === 'guides') revalidateTag('guides');
    else if (table === 'announcements') revalidateTag('updates');
    else if (table === 'departments') revalidateTag('departments');
    else return;
    revalidatePath('/', 'layout');
  } catch {}
}

function cleanBody(table: string, body: R): R {
  if ('departments' in body && table !== 'departments') body.departments = cleanDepartmentIds(body.departments);
  if (table === 'departments') {
    body.id = String(body.id ?? '').trim();
    body.name = String(body.name ?? '').trim().slice(0, 120);
    body.faculty = String(body.faculty ?? '').trim().slice(0, 120);
  }
  return body;
}

function validate(table: string, body: R): string | null {
  if (table === 'guides' && (!String(body.slug ?? '').trim() || !String(body.title ?? '').trim())) return 'Title and slug are required.';
  if (table === 'announcements' && (!String(body.title ?? '').trim() || !String(body.body ?? '').trim())) return 'Title and message are required.';
  if (table === 'departments') {
    if (!DEPT_RE.test(body.id)) return 'Department id must be lowercase letters, numbers and hyphens.';
    if (!body.name) return 'Department name is required.';
  }
  return null;
}

export const GET = adminRead<P>(async ({ params }) => {
  const cfg = T[params.table];
  if (!cfg) return err('Not available.', 503);
  const r = await sb(`${params.table}?select=*&order=${cfg.order}${cfg.limit ? `&limit=${cfg.limit}` : ''}`);
  return Response.json({ rows: r.ok ? await r.json() : [] });
});

export const POST = adminWrite<P>(async ({ req, actor, params }) => {
  const { table } = params;
  const cfg = T[table];
  if (!cfg) return no('Not available.', 503);
  if (!cfg.can.includes('post')) return no('Use PATCH.', 400);
  const raw = await req.json().catch(() => null);
  if (!raw || typeof raw !== 'object') return no('Invalid data.', 400);
  const body = cleanBody(table, pick(raw, cfg.fields));
  const problem = validate(table, body);
  if (problem) return no(problem, 400);

  // Look up the current row so the history can say what really changed.
  let existing: R | undefined;
  if (body[cfg.key]) {
    const e = await sb(`${table}?${cfg.key}=eq.${enc(String(body[cfg.key]))}&select=*`);
    if (e.ok) existing = (await e.json())[0];
  }

  // Guides: remember who verified and when. verified_by is only ever set here, never taken from the client.
  let verifyChanged = false;
  let verifyDate: string | null = null;
  if (table === 'guides') {
    body.updated_at = new Date().toISOString();
    if ('last_verified' in body) {
      verifyDate = (body.last_verified as string | null) || null;
      body.last_verified = verifyDate;
      if (verifyDate !== (existing?.last_verified ?? null)) {
        verifyChanged = true;
        body.verified_by = verifyDate ? actor : null;
      }
    }
  }

  const r = await sb(`${table}?on_conflict=${cfg.key}`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(body) });
  if (!r.ok) return no((await r.text()).slice(0, 200), 400);
  const row: R = ((await r.json().catch(() => [])) as R[])[0] ?? body;
  invalidateTableCache(table);

  const target = String(row[cfg.key] ?? body[cfg.key] ?? '');
  const label = cfg.label({ ...existing, ...body, ...row });
  const entries: AuditEntry[] = [];
  if (!existing) {
    entries.push({ action: 'create', table, target, summary: `Created ${cfg.noun} ${label}` });
  } else {
    const changed = cfg.fields.filter((f) => f !== cfg.key && f !== 'last_verified' && f in body && !same(existing![f], body[f]));
    if (verifyChanged && !verifyDate) changed.push('last_verified (cleared)');
    if (changed.length || !verifyChanged) {
      entries.push({ action: 'update', table, target, summary: changed.length ? `Edited ${cfg.noun} ${label}: ${changed.join(', ')}` : `Saved ${cfg.noun} ${label} with no changes` });
    }
  }
  if (table === 'guides' && verifyChanged && verifyDate) {
    entries.push({ action: 'verify', table, target, summary: `Marked ${label} as verified on ${verifyDate}` });
  }
  return { response: Response.json({ ok: true, row }), audit: entries };
});

export const PATCH = adminWrite<P>(async ({ req, params }) => {
  const { table } = params;
  const cfg = T[table];
  if (!cfg) return no('Not available.', 503);
  if (!cfg.can.includes('patch')) return no('Not allowed.', 400);
  const { id, ...rest } = await req.json().catch(() => ({}));
  const patch = pick(rest, cfg.fields);
  if (id === undefined || !Object.keys(patch).length) return no('Nothing to update.', 400);
  const r = await sb(`${table}?${cfg.key}=eq.${enc(String(id))}&select=${cfg.cols}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
  if (!r.ok) return no('Update failed.', 400);
  const row: R | undefined = ((await r.json().catch(() => [])) as R[])[0];
  if (!row) return no('Not found.', 404);
  invalidateTableCache(table);

  const label = cfg.label(row);
  let entry: AuditEntry;
  if (table === 'comments') entry = { action: 'approve', table, target: String(id), summary: `${patch.approved ? 'Approved' : 'Hid'} comment ${label}` };
  else if (table === 'reports') entry = { action: 'update', table, target: String(id), summary: `Marked report ${label} as ${patch.resolved ? 'resolved' : 'open'}` };
  else entry = { action: 'update', table, target: String(id), summary: `Updated ${cfg.noun} ${label}` };
  return { response: Response.json({ ok: true }), audit: entry };
});

export const DELETE = adminWrite<P>(async ({ req, params }) => {
  const { table } = params;
  const cfg = T[table];
  if (!cfg) return no('Not available.', 503);
  if (!cfg.can.includes('delete')) return no('Not allowed.', 400);
  const key = new URL(req.url).searchParams.get('key') ?? '';
  if (!key) return no('Missing key.', 400);
  const all = key === '*' && table === 'search_misses';

  // A department that guides or updates still point at is only deleted when the editor confirms with force=1.
  // Deleting it then removes it from those items. Items that only had this department become visible to everyone.
  let detached = '';
  if (table === 'departments') {
    const filter = `departments=cs.${enc(JSON.stringify([key]))}`;
    const [g, a] = await Promise.all([sb(`guides?${filter}&select=slug,departments`), sb(`announcements?${filter}&select=id,departments`)]);
    const guides = g.ok ? ((await g.json()) as R[]) : [];
    const updates = a.ok ? ((await a.json()) as R[]) : [];
    const { guides: ng, updates: na, becomePublic, inUse, parts } = departmentUsage(key, guides, updates);
    if (inUse) {
      if (new URL(req.url).searchParams.get('force') !== '1') {
        return { response: Response.json({ error: `This department is still used by ${parts}.`, inUse: { guides: ng, updates: na, becomePublic } }, { status: 409 }), audit: null };
      }
      const strip = (x: R) => withoutDepartment(x, key);
      const results = await Promise.all([
        ...guides.map((x) => sb(`guides?slug=eq.${enc(x.slug)}`, { method: 'PATCH', body: JSON.stringify({ departments: strip(x) }) })),
        ...updates.map((x) => sb(`announcements?id=eq.${enc(String(x.id))}`, { method: 'PATCH', body: JSON.stringify({ departments: strip(x) }) })),
      ]);
      if (results.some((r) => !r.ok)) return no('Could not remove the department from every guide and update. Nothing was deleted.', 400);
      try { revalidateTag('guides'); revalidateTag('updates'); } catch {}
      detached = ` and removed it from ${parts}${becomePublic ? ` (${becomePublic} now show${becomePublic === 1 ? 's' : ''} to everyone)` : ''}`;
    }
  }

  const filter = all ? 'not.is.null' : `eq.${enc(key)}`;
  const r = await sb(`${table}?${cfg.key}=${filter}&select=${cfg.cols}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
  if (!r.ok) return no('Delete failed.', 400);
  const rows = ((await r.json().catch(() => [])) as R[]);
  if (!rows.length) return no('Not found.', 404);
  invalidateTableCache(table);

  const entry: AuditEntry = all
    ? { action: 'delete', table, target: '*', summary: `Cleared ${rows.length} missed search${rows.length === 1 ? '' : 'es'}` }
    : { action: 'delete', table, target: key, summary: `Deleted ${cfg.noun} ${cfg.label(rows[0])}${detached}`.trim() };
  return { response: Response.json({ ok: true }), audit: entry };
});
