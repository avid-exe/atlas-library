import { revalidatePath, revalidateTag } from 'next/cache';
import { dbOn, isAdmin, sb } from '@/lib/db';

const T: Record<string, { order: string; key: string; fields: string[] }> = {
  comments: { order: 'created_at.desc', key: 'id', fields: ['approved'] },
  guides: { order: 'updated_at.desc', key: 'slug', fields: ['slug', 'title', 'category', 'summary', 'steps', 'mistakes', 'images', 'source_title', 'source_owner', 'source_url', 'last_verified', 'published', 'key_facts', 'troubleshooting', 'related', 'valid_until'] },
  reports: { order: 'created_at.desc', key: 'id', fields: ['resolved'] },
  search_misses: { order: 'created_at.desc', key: 'id', fields: [] },
  announcements: { order: 'created_at.desc', key: 'id', fields: ['id', 'title', 'body', 'source_url', 'active'] },
};
type Ctx = { params: Promise<{ table: string }> };
const pick = (o: Record<string, unknown>, f: string[]) => Object.fromEntries(f.filter((k) => k in o).map((k) => [k, o[k]]));
const err = (error: string, status: number) => Response.json({ error }, { status });

function invalidateTableCache(table: string) {
  try {
    if (table === 'guides') {
      revalidateTag('guides');
      revalidatePath('/', 'layout');
    } else if (table === 'announcements') {
      revalidateTag('updates');
      revalidatePath('/', 'layout');
    }
  } catch {}
}

async function gate(table: string) {
  if (!(await isAdmin())) return err('Not signed in.', 401);
  if (!dbOn || !T[table]) return err('Not available.', 503);
  return null;
}

export async function GET(_: Request, { params }: Ctx) {
  const { table } = await params; const g = await gate(table); if (g) return g;
  const r = await sb(`${table}?select=*&order=${T[table].order}`);
  return Response.json({ rows: r.ok ? await r.json() : [] });
}

export async function POST(req: Request, { params }: Ctx) {
  const { table } = await params; const g = await gate(table); if (g) return g;
  if (['comments', 'reports', 'search_misses'].includes(table)) return err('Use PATCH.', 400);
  const body = pick(await req.json(), T[table].fields);
  if (table === 'guides') body.updated_at = new Date().toISOString();
  const r = await sb(`${table}?on_conflict=${T[table].key}`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(body) });
  if (r.ok) {
    invalidateTableCache(table);
    return Response.json({ ok: true });
  }
  return err((await r.text()).slice(0, 200), 400);
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { table } = await params; const g = await gate(table); if (g) return g;
  const { id, ...rest } = await req.json();
  const r = await sb(`${table}?${T[table].key}=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(pick(rest, T[table].fields)) });
  if (r.ok) {
    invalidateTableCache(table);
    return Response.json({ ok: true });
  }
  return err('Update failed.', 400);
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { table } = await params; const g = await gate(table); if (g) return g;
  const key = new URL(req.url).searchParams.get('key') ?? '';
  const filter = key === '*' && table === 'search_misses' ? 'not.is.null' : `eq.${encodeURIComponent(key)}`;
  const r = await sb(`${table}?${T[table].key}=${filter}`, { method: 'DELETE' });
  if (r.ok) {
    invalidateTableCache(table);
    return Response.json({ ok: true });
  }
  return err('Delete failed.', 400);
}
