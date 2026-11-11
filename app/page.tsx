import Link from 'next/link';
import { Search, MessageCircleQuestion } from 'lucide-react';
import { CategoryGrid, RecentUpdates } from '@/components/atlas/DeptContent';
import { PageShell } from '@/components/atlas/Layout';
import { StatusBadge } from '@/components/atlas/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getGuides, getUpdates } from '@/lib/db';
import { withRecommended } from '@/lib/recommend';
import { STALE_DAYS, statusOf } from '@/lib/status';

export const revalidate = 300;

export default async function Home() {
  const [guides, rawUpdates] = await Promise.all([getGuides(), getUpdates()]);
  const updates = withRecommended(rawUpdates, guides, statusOf);
  const atlas = process.env.NEXT_PUBLIC_ATLAS_URL;
  const labels = [
    { status: 'verified' as const, text: `Checked against the official source in the last ${STALE_DAYS} days.` },
    { status: 'review' as const, text: 'Not yet checked, confirm before you act.' },
    { status: 'expired' as const, text: `Not re-checked in over ${STALE_DAYS} days, may be out of date.` },
    { status: 'closed' as const, text: 'The application or event window has ended.' },
  ];
  return (
    <PageShell>
      <section className="hero-grid py-10 text-center sm:py-16">
        <div className="mx-auto max-w-3xl">
        <p className="mb-5 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Your UNILESA student guide</p>
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-balance sm:text-5xl">Find what you need.<br /><span className="text-muted-foreground">Know where to start.</span></h1>
        <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-muted-foreground">Clear guides for life at UNILESA, linked to official sources and labelled so you know how recently they were checked.</p>
        <form role="search" action="/guides" className="mx-auto mt-6 flex max-w-md items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-sm focus-within:border-ring focus-within:ring-1 focus-within:ring-ring">
          <label htmlFor="home-search" className="sr-only">Search guides</label>
          <Input id="home-search" name="q" placeholder="Search guides, e.g. course registration" className="h-8 min-w-0 border-0 bg-transparent shadow-none focus-visible:outline-none focus-visible:ring-0" />
          <Button type="submit" size="icon" className="size-8 shrink-0" aria-label="Search guides"><Search aria-hidden="true" /></Button>
        </form>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {atlas && <Button asChild><a href={atlas} target="_blank" rel="noreferrer">Ask Atlas</a></Button>}
          <Button asChild variant="secondary"><Link href="/guides">Browse guides</Link></Button>
        </div>
        </div>
      </section>

      <section className="mt-4 border-t border-border pt-8 sm:pt-10" aria-labelledby="cats">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Start here</p>
        <h2 id="cats" className="text-2xl font-semibold tracking-tight">Where students go most</h2>
        <CategoryGrid items={guides.map((g) => ({ category: g.category, audience_faculties: g.audience_faculties ?? [], audience_departments: g.audience_departments ?? [] }))} />
      </section>

      <RecentUpdates updates={updates} />

      <section className="mt-14 rounded-2xl border border-border bg-muted/40 p-5 sm:p-8" aria-labelledby="labels">
        <h2 id="labels" className="text-xl font-semibold">How we label information</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {labels.map((l) => (
            <li key={l.status} className="rounded-xl border border-border bg-card p-5"><StatusBadge status={l.status} /><p className="mt-3 text-sm text-muted-foreground">{l.text}</p></li>
          ))}
        </ul>
      </section>
      <p className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <MessageCircleQuestion className="size-4 shrink-0" aria-hidden="true" />
        <span>Spotted something outdated or missing?</span>
        <Link href="/feedback" className="font-medium text-link underline-offset-4 hover:underline">Report it here.</Link>
      </p>
    </PageShell>
  );
}
