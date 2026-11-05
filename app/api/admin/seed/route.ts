import { revalidatePath, revalidateTag } from 'next/cache';
import { guides } from '@/lib/data';
import { dbOn, isAdmin, sb } from '@/lib/db';

export async function POST() {
  if (!(await isAdmin())) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  if (!dbOn) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const rows = guides.map((g) => ({
    slug: g.slug, title: g.title, category: g.category, summary: g.summary, steps: g.steps, mistakes: g.mistakes, images: g.images ?? [],
    source_title: g.source.title, source_owner: g.source.owner, source_url: g.source.url, last_verified: g.source.lastVerified, published: true,
    key_facts: g.keyFacts ?? [], troubleshooting: g.troubleshooting ?? [], related: g.related ?? [], valid_until: g.validUntil ?? null,
  }));
  const r = await sb('guides?on_conflict=slug', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows) });
  if (r.ok) {
    try {
      revalidateTag('guides');
      revalidatePath('/', 'layout');
    } catch {}
    return Response.json({ ok: true });
  }
  return Response.json({ error: 'Import failed.' }, { status: 400 });
}
