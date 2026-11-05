import type { Metadata } from 'next';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { GuidesBrowser } from '@/components/atlas/GuidesBrowser';
import { getGuides } from '@/lib/db';

export const revalidate = 300;
export const metadata: Metadata = { title: 'Guides — Atlas Library', description: 'Student guides for UNILESA, each with its official source and verification date.' };

export default async function GuidesPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const { q = '', category = '' } = await searchParams;
  return (
    <PageShell>
      <PageIntro title="Guides" intro="Step-by-step help for common student tasks. Always confirm on the official source before you act." />
      <GuidesBrowser guides={await getGuides()} initialQ={q} initialCat={category} />
    </PageShell>
  );
}
