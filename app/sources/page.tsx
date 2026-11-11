import type { Metadata } from 'next';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { SourcesTable } from '@/components/atlas/SourcesTable';
import { getGuides } from '@/lib/db';
import { statusOf } from '@/lib/status';

export const revalidate = 300;
export const metadata: Metadata = { title: 'Sources — Atlas Library', description: 'Every official source behind Atlas Library guides, with verification status.' };

export default async function SourcesPage() {
  const all = (await getGuides()).map((g) => ({ ...g.source, category: g.category, status: statusOf(g.source.lastVerified, g.validUntil, g.statusOverride), validUntil: g.validUntil ?? null, statusOverride: g.statusOverride ?? null, key: g.slug }));
  return (
    <PageShell>
      <PageIntro title="Sources" intro="The official pages behind every guide, and when each was last checked." />
      <SourcesTable all={all} />
    </PageShell>
  );
}
