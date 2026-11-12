import { alertNewGuide } from '@/lib/guide-alert';
import { revalidatePath, revalidateTag } from 'next/cache';
import { adminRead, adminWrite, type AuditEntry } from '@/lib/admin-route';
import { sb } from '@/lib/db';
import { cleanGuideSlugs } from '@/lib/recommend';
import { cleanStatus } from '@/lib/status';

type R = Record<string, any>;
export const maxDuration = 60;
type P = { table: string };
type Method = 'post' | 'patch' | 'delete';

// What each table allows. Anything not listed here cannot be touched through this route.
const T: Record<string, { order: string; key: string; fields: string[]; can: Method[]; limit?: number; cols: string; noun: string; label: (r: R) => string }> = {
  comments: { order: 'created_at.desc', key: 'id', fields: ['approved'], can: ['patch', 'delete'], cols: 'id,guide_slug', noun: 'comment', label: (r) => `on ${r.guide_slug}` },
  guides: {
    order: 'updated_at.desc', key: 'slug', can: ['post', 'patch', 'delete'], cols: 'slug,title', noun: 'guide', label: (r) => `"${r.title}"`,
    fields: ['slug', 'title', 'category', 'summary', 'steps', 'mistakes', 'images', 'source_title', 'source_owner', 'source_url', 'last_verified', 'published', 'publish_at', 'key_facts', 'troubleshooting', 'related', 'valid_until', 'status_override'],
  },
  reports: { order: 'created_at.desc', key: 'id', fields: ['resolved', 'hidden'], can: ['patch', 'delete'], cols: 'id,guide_slug,type', noun: 'report', label: (r) => (r.type === 'general' ? '(general feedback)' : `on ${r.guide_slug}`) },
  search_misses: { order: 'created_at.desc', key: 'id', fields: ['hidden'], can: ['patch', 'delete'], cols: 'id', noun: 'missed search', label: () => '' },
  announcements: { order: 'created_at.desc', key: 'id', fields: ['id', 'title', 'body', 'source_url', 'active', 'publish_at', 'recommended_guides'], can: ['post', 'patch', 'delete'], cols: 'id,title', noun: 'update', label: (r) => `"${r.title}"` },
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
    else return;
    revalidatePath('/', 'layout');
  } catch {}
}

async function cleanBody(table: string, body: R): Promise<R> {
  if ('recommended_guides' in body) body.recommended_guides = cleanGuideSlugs(body.recommended_guides);
  // A status set by hand must be one of the four known statuses. Anything else means "automatic".
  if ('status_override' in body) body.status_override = cleanStatus(body.status_override);
  return body;
}

async function validate(table: string, body: R): Promise<string | null> {
  if (table === 'guides' && (!String(body.slug ?? '').trim() || !String(body.title ?? '').trim())) return 'Title and slug are required.';
  if (table === 'announcements' && (!String(body.title ?? '').trim() || !String(body.body ?? '').trim())) return 'Title and message are required.';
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
  const body = await cleanBody(table, pick(raw, cfg.fields));
  if ('publish_at' in body) {
    if (body.publish_at) {
      const when = new Date(body.publish_at);
      if (!Number.isFinite(when.getTime()) || when.getTime() <= Date.now()) return no('Choose a future publishing time.', 400);
      body.publish_at = when.toISOString();
      body[table === 'guides' ? 'published' : 'active'] = false;
    } else body.publish_at = null;
  }
  const problem = await validate(table, body);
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
  let notificationWarning = '';
  if (table === 'guides' && row.published && !existing?.published) {
    try { const sent = await alertNewGuide(row as { slug: string; title: string; summary: string }); if (sent && (sent.failed || sent.skipped)) notificationWarning = 'Some new-guide alerts could not be delivered.'; }
    catch { notificationWarning = 'Guide saved, but its new-guide alert failed.'; }
  }
  return { response: Response.json({ ok: true, row, notificationWarning }), audit: entries };
});

export const PATCH = adminWrite<P>(async ({ req, params }) => {
  const { table } = params;
  const cfg = T[table];
  if (!cfg) return no('Not available.', 503);
  if (!cfg.can.includes('patch')) return no('Not allowed.', 400);
  const { id, term, ...rest } = await req.json().catch(() => ({}));
  if ('hidden' in rest && typeof rest.hidden !== 'boolean') return no('Hidden must be true or false.', 400);
  if (table === 'search_misses' && typeof term === 'string' && term.trim()) {
    if (typeof rest.hidden !== 'boolean') return no('Hidden must be true or false.', 400);
    const result = await sb(`search_misses?q=eq.${enc(term)}`, { method: 'PATCH', body: JSON.stringify({ hidden: rest.hidden }) });
    if (!result.ok) return no('Could not change visibility. Run the latest supabase.sql.', 400);
    return { response: Response.json({ ok: true }), audit: { action: 'update', table, target: term, summary: `${rest.hidden ? 'Hid' : 'Restored'} missed searches for "${term}"` } };
  }
  const visibilityField = table === 'guides' ? 'published' : table === 'announcements' ? 'active' : null;
  const patch = pick(rest, visibilityField ? [visibilityField] : cfg.fields);
  if (visibilityField) {
    if (typeof patch[visibilityField] !== 'boolean') return no('Visibility must be true or false.', 400);
    patch.publish_at = null; // A manual visibility choice cancels pending publication.
    if (table === 'guides') patch.updated_at = new Date().toISOString();
  }
  if (id === undefined || !Object.keys(patch).length) return no('Nothing to update.', 400);
  const r = await sb(`${table}?${cfg.key}=eq.${enc(String(id))}&select=${cfg.cols}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(patch) });
  if (!r.ok) return no('Update failed.', 400);
  const row: R | undefined = ((await r.json().catch(() => [])) as R[])[0];
  if (!row) return no('Not found.', 404);
  invalidateTableCache(table);

  const label = cfg.label(row);
  let entry: AuditEntry;
  if (table === 'comments') entry = { action: 'approve', table, target: String(id), summary: `${patch.approved ? 'Approved' : 'Hid'} comment ${label}` };
  else if ('hidden' in patch) entry = { action: 'update', table, target: String(id), summary: `${patch.hidden ? 'Hid' : 'Restored'} ${cfg.noun} ${label}` };
  else if (table === 'reports') entry = { action: 'update', table, target: String(id), summary: `Marked report ${label} as ${patch.resolved ? 'resolved' : 'open'}` };
  else entry = { action: 'update', table, target: String(id), summary: `${visibilityField && patch[visibilityField] ? 'Showed' : 'Hid'} ${cfg.noun} ${label}` };
  return { response: Response.json({ ok: true }), audit: entry };
});

export const DELETE = adminWrite<P>(async ({ req, params }) => {
  const { table } = params;
  const cfg = T[table];
  if (!cfg) return no('Not available.', 503);
  if (table === 'audit_log') {
    if (new URL(req.url).searchParams.get('key') !== '*') return no('Use Clear all history.', 400);
    const r = await sb('audit_log?id=not.is.null', { method: 'DELETE' });
    if (!r.ok) return no('Could not clear history.', 500);
    return { response: Response.json({ ok: true }), audit: { action: 'delete', table, target: '*', summary: 'Cleared all previous admin history' } };
  }
  if (!cfg.can.includes('delete')) return no('Not allowed.', 400);
  const term = new URL(req.url).searchParams.get('term');
  if (table === 'search_misses' && term !== null) {
    if (!term.trim()) return no('Missing search term.', 400);
    const r = await sb(`search_misses?q=eq.${enc(term)}&select=id`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (!r.ok) return no('Delete failed.', 400);
    const rows = (await r.json()) as R[];
    return {
      response: Response.json({ ok: true }),
      audit: { action: 'delete', table, target: term, summary: `Deleted ${rows.length} missed search${rows.length === 1 ? '' : 'es'} for "${term}"` },
    };
  }
  const key = new URL(req.url).searchParams.get('key') ?? '';
  if (!key) return no('Missing key.', 400);
  const all = key === '*' && table === 'search_misses';

  const filter = all ? 'not.is.null' : `eq.${enc(key)}`;
  const r = await sb(`${table}?${cfg.key}=${filter}&select=${cfg.cols}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
  if (!r.ok) return no('Delete failed.', 400);
  const rows = ((await r.json().catch(() => [])) as R[]);
  if (!rows.length) return no('Not found.', 404);
  invalidateTableCache(table);

  const entry: AuditEntry = all
    ? { action: 'delete', table, target: '*', summary: `Cleared ${rows.length} missed search${rows.length === 1 ? '' : 'es'}` }
    : { action: 'delete', table, target: key, summary: `Deleted ${cfg.noun} ${cfg.label(rows[0])}`.trim() };
  return { response: Response.json({ ok: true }), audit: entry };
});
