import type { Metadata } from 'next';
import Link from 'next/link';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { DepartmentPicker } from '@/components/atlas/DepartmentPicker';
import { GuidesBrowser } from '@/components/atlas/GuidesBrowser';
import { getDepartments, getGuides } from '@/lib/db';
import { statusOf } from '@/lib/status';

export const revalidate = 300;
export const metadata: Metadata = { title: 'Guides — Atlas Library', description: 'Student guides for UNILESA, each with its official source and verification date.' };

export default async function GuidesPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const { q = '', category = '' } = await searchParams;
  const [guides, departments] = await Promise.all([getGuides(), getDepartments()]);
  const statuses = Object.fromEntries(guides.map((g) => [g.slug, statusOf(g.source.lastVerified, g.validUntil)]));
  return (
    <PageShell>
      <PageIntro title="Guides" intro="Step-by-step help for common student tasks. Always confirm on the official source before you act." />
      <DepartmentPicker departments={departments} className="mb-6" />
      <GuidesBrowser guides={guides} statuses={statuses} initialQ={q} initialCat={category} />
      <p className="mt-12 text-sm text-muted-foreground not-print">
        Want Atlas on your phone? On iPhone, tap Share, then Add to Home Screen. <Link href="/install" className="text-link underline underline-offset-4 hover:no-underline">More about installing the app</Link>.
      </p>
    </PageShell>
  );
}
