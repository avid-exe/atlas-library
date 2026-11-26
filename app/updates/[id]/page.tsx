import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { PageShell } from '@/components/atlas/Layout';
import { RecommendedGuides } from '@/components/atlas/RecommendedGuides';
import { NeutralBadge } from '@/components/atlas/StatusBadge';
import { getGuides, getUpdates } from '@/lib/db';
import { withRecommended } from '@/lib/recommend';
import { fmt, statusOf } from '@/lib/status';

export const revalidate = 300;

type Params = { params: Promise<{ id: string }> };

async function findUpdate(id: string) {
  const [rawUpdates, guides] = await Promise.all([getUpdates(), getGuides()]);
  return withRecommended(rawUpdates, guides, statusOf).find((u) => u.id === id);
}

export async function generateStaticParams() {
  const updates = await getUpdates();
  return updates.map((u) => ({ id: u.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const update = await findUpdate(id);
  if (!update) return { title: 'Update not found — Atlas Library' };
  return {
    title: `${update.title} — Atlas Library`,
    description: update.body.replace(/\s+/g, ' ').slice(0, 160),
  };
}

export default async function UpdateDetail({ params }: Params) {
  const { id } = await params;
  const update = await findUpdate(id);
  if (!update) notFound();

  return (
    <PageShell narrow>
      <div className="not-print">
        <Link href="/updates" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to updates
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <p className="text-xs text-muted-foreground">{fmt(update.created_at.slice(0, 10))}</p>
        <NeutralBadge>Update</NeutralBadge>
      </div>
      <h1 className="mt-3 break-words text-3xl font-semibold tracking-tight">{update.title}</h1>
      <p className="mt-4 whitespace-pre-wrap break-words leading-relaxed text-muted-foreground">{update.body}</p>
      {update.source_url && (
        <a href={update.source_url} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-1 text-sm text-link underline underline-offset-4 hover:no-underline">
          Open official source <ExternalLink className="size-3.5" />
        </a>
      )}
      <RecommendedGuides guides={update.recommended} />
    </PageShell>
  );
}
