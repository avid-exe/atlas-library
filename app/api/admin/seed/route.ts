import { revalidatePath, revalidateTag } from 'next/cache';
import { adminWrite } from '@/lib/admin-route';
import { guides } from '@/lib/data';
import { sb } from '@/lib/db';

export const POST = adminWrite(async () => {
  const rows = guides.map((g) => ({
    slug: g.slug, title: g.title, category: g.category, summary: g.summary, steps: g.steps, mistakes: g.mistakes, images: g.images ?? [],
    source_title: g.source.title, source_owner: g.source.owner, source_url: g.source.url, last_verified: g.source.lastVerified, published: true,
    key_facts: g.keyFacts ?? [], troubleshooting: g.troubleshooting ?? [], related: g.related ?? [], valid_until: g.validUntil ?? null,
  }));
  // return=representation with ignore-duplicates returns only the rows that were really inserted.
  const r = await sb('guides?on_conflict=slug&select=slug', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(rows) });
  if (!r.ok) return { response: Response.json({ error: 'Import failed.' }, { status: 400 }), audit: null };
  const added: { slug: string }[] = await r.json().catch(() => []);
  try {
    revalidateTag('guides');
    revalidatePath('/', 'layout');
  } catch {}
  return {
    response: Response.json({ ok: true, added: added.length }),
    audit: { action: 'import', table: 'guides', target: null, summary: `Imported starter guides (${added.length} new, ${rows.length - added.length} already existed)` },
  };
});
