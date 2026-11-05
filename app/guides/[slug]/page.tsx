import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Archive, ArrowLeft, ExternalLink, Lock, TriangleAlert, CircleX } from 'lucide-react';
import { PageShell } from '@/components/atlas/Layout';
import { StatusBadge } from '@/components/atlas/StatusBadge';
import { GuideCard } from '@/components/atlas/GuideCard';
import { GuideActions } from '@/components/atlas/GuideActions';
import { Rich } from '@/components/atlas/Rich';
import Comments from '@/components/Comments';
import { Button } from '@/components/ui/button';
import { getGuides } from '@/lib/db';
import { STALE_DAYS, fmt, statusOf } from '@/lib/status';

export const revalidate = 300;

export async function generateStaticParams() {
  const guides = await getGuides();
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = (await getGuides()).find((x) => x.slug === slug);
  if (!g) return { title: 'Guide not found — Atlas Library' };
  return {
    title: `${g.title} — Atlas Library`,
    description: g.summary,
    openGraph: {
      title: g.title,
      description: g.summary,
      type: 'article',
    },
  };
}

export default async function GuideDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const all = await getGuides();
  const guide = all.find((x) => x.slug === slug);
  if (!guide) notFound();

  const s = guide.source;
  const status = statusOf(s.lastVerified, guide.validUntil);
  const related = (guide.related ?? [])
    .map((r) => all.find((g) => g.slug === r))
    .filter((g) => g && g.slug !== guide.slug);

  const banner = {
    review: {
      cls: 'border-review-border bg-review-bg text-review-text',
      Icon: TriangleAlert,
      text: 'This guide has not been checked yet. Confirm on the official page before you act.',
    },
    expired: {
      cls: 'border-expired-border bg-expired-bg text-expired-text',
      Icon: CircleX,
      text: `This guide has not been re-checked in over ${STALE_DAYS} days. Confirm on the official page before you act.`,
    },
    closed: {
      cls: 'border-border bg-muted text-muted-foreground',
      Icon: Archive,
      text: 'This guide is closed. The window it describes has ended. Check the official source for the next date.',
    },
  }[status as 'review' | 'expired' | 'closed'];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: guide.title,
    description: guide.summary,
    step: guide.steps.map((text, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: `Step ${index + 1}`,
      text: text,
    })),
  };

  return (
    <PageShell narrow>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="not-print">
        <Link
          href="/guides"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Back to guides
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <StatusBadge status={status} />
        <span className="text-sm text-muted-foreground">{guide.category}</span>
      </div>

      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{guide.title}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{guide.summary}</p>

      {banner && (
        <div role="note" className={`mt-6 flex gap-3 rounded-xl border p-4 text-sm ${banner.cls}`}>
          <banner.Icon className="size-5 shrink-0" />
          <p>{banner.text}</p>
        </div>
      )}

      {!!guide.keyFacts?.length && (
        <section aria-label="At a glance" className="mt-6 rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">At a glance</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            {guide.keyFacts.map((f) => (
              <div key={f.label}>
                <dt className="text-muted-foreground">{f.label}</dt>
                <dd className="font-medium">
                  <Rich text={f.value} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <div className="mt-6 not-print">
        <Button asChild size="lg">
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            Open official source <ExternalLink className="ml-1.5 size-4" />
          </a>
        </Button>
      </div>

      {guide.images?.map((img) => (
        <figure key={img.src} className="mt-8">
          <img
            src={img.src}
            alt={img.alt}
            loading="lazy"
            className="w-full rounded-xl border border-border"
          />
          {img.caption && <figcaption className="mt-2 text-sm text-muted-foreground">{img.caption}</figcaption>}
        </figure>
      ))}

      <h2 className="mt-10 text-xl font-semibold">Steps</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-6">
        {guide.steps.map((x) => (
          <li key={x} className="leading-relaxed">
            <Rich text={x} />
          </li>
        ))}
      </ol>

      <h2 className="mt-10 text-xl font-semibold">Mistakes to avoid</h2>
      <ul className="mt-3 list-disc space-y-2 pl-6">
        {guide.mistakes.map((x) => (
          <li key={x} className="leading-relaxed text-muted-foreground">
            <Rich text={x} />
          </li>
        ))}
      </ul>

      {!!guide.troubleshooting?.length && (
        <>
          <h2 className="mt-10 text-xl font-semibold">If something goes wrong</h2>
          <div className="mt-3 space-y-2">
            {guide.troubleshooting.map((t) => (
              <details key={t.q} className="group rounded-xl border border-border bg-card p-4">
                <summary className="cursor-pointer font-medium">{t.q}</summary>
                <p className="mt-2 text-sm text-muted-foreground">
                  <Rich text={t.a} />
                </p>
              </details>
            ))}
          </div>
        </>
      )}

      <section className="mt-10 rounded-xl border border-border bg-card p-5" aria-label="Source">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Source</dt>
            <dd className="font-medium">{s.title}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Owner</dt>
            <dd className="font-medium">{s.owner}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last verified</dt>
            <dd className="font-medium">{fmt(s.lastVerified)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <StatusBadge status={status} />
            </dd>
          </div>
          {guide.validUntil && (
            <div>
              <dt className="text-muted-foreground">Valid until</dt>
              <dd className="font-medium">{fmt(guide.validUntil)}</dd>
            </div>
          )}
        </dl>
      </section>

      <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Lock className="size-4 shrink-0" /> Never enter your password anywhere except the official UNILESA site.
      </p>

      <GuideActions slug={guide.slug} title={guide.title} steps={guide.steps} />

      {related.length > 0 && (
        <section className="mt-12 not-print" aria-labelledby="rel">
          <h2 id="rel" className="text-xl font-semibold">Related guides</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {related.map((g) => (
              <GuideCard key={g!.slug} guide={g!} />
            ))}
          </div>
        </section>
      )}

      <div className="not-print">
        <Comments slug={guide.slug} />
      </div>
    </PageShell>
  );
}
