import { dbOn, getGuides, sb } from '@/lib/db';
import { liveResponse } from '@/lib/live-response';
import { cleanGuideSlugs } from '@/lib/recommend';

export const dynamic = 'force-dynamic';

type Row = { id: string; title: string; created_at: string; recommended_guides: string[] | null };
type Item = { id: string; title: string; created_at: string; kind: 'Guide' | 'Update'; href: string };

// Public, anonymous read for the header bell. An update with published recommended guides
// produces an Update item plus one Guide item for each published guide.
export async function GET() {
  if (!dbOn) return liveResponse({ items: [] });
  try {
    const now = encodeURIComponent(new Date().toISOString());
    const r = await sb(
      `announcements?active=eq.true&or=(publish_at.is.null,publish_at.lte.${now})&select=id,title,created_at,recommended_guides&order=created_at.desc&limit=10`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!r.ok) return liveResponse({ error: 'Unavailable' }, 503);
    const rows: Row[] = await r.json();
    const guides = new Map((await getGuides()).map((g) => [g.slug, g.title]));
    const seenGuides = new Set<string>();
    const items: Item[] = [];

    for (const row of rows) {
      items.push({ id: `update:${row.id}`, title: row.title, created_at: row.created_at, kind: 'Update', href: `/updates/${encodeURIComponent(row.id)}` });
      for (const slug of cleanGuideSlugs(row.recommended_guides)) {
        const title = guides.get(slug);
        if (!title || seenGuides.has(slug)) continue;
        seenGuides.add(slug);
        items.push({ id: `guide:${slug}`, title, created_at: row.created_at, kind: 'Guide', href: `/guides/${slug}` });
      }
    }

    items.sort((a, b) => {
      const byDate = b.created_at.localeCompare(a.created_at);
      if (byDate) return byDate;
      return a.kind === b.kind ? 0 : a.kind === 'Update' ? -1 : 1;
    });

    return liveResponse({ items: items.slice(0, 10) });
  } catch {
    return liveResponse({ error: 'Unavailable' }, 503);
  }
}
