import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { PageShell } from '@/components/atlas/Layout';
import { StatusBadge } from '@/components/atlas/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getGuides, getUpdates } from '@/lib/db';
import { STALE_DAYS, fmt } from '@/lib/status';

export const revalidate = 300;

export default async function Home() {
  const guides = await getGuides();
  const updates = (await getUpdates()).slice(0, 3);
  const categories = Array.from(new Set(guides.map((g) => g.category)));
  const atlas = process.env.NEXT_PUBLIC_ATLAS_URL;
  const labels = [
    { status: 'verified' as const, text: `Checked against the official source in the last ${STALE_DAYS} days.` },
    { status: 'review' as const, text: 'Not yet checked, confirm before you act.' },
    { status: 'expired' as const, text: `Not re-checked in over ${STALE_DAYS} days, may be out of date.` },
    { status: 'closed' as const, text: 'The application or event window has ended.' },
  ];
  return (
    <PageShell>
      <section className="mx-auto max-w-3xl py-12 text-center sm:py-20">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">Find what you need at UNILESA, with the official source behind it.</h1>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">Plain-language guides for students, each linked to the official page and labelled by how recently it was checked.</p>
        <form role="search" action="/guides" className="mx-auto mt-8 flex max-w-xl gap-2">
          <label htmlFor="home-search" className="sr-only">Search guides</label>
          <Input id="home-search" name="q" placeholder="Search guides, e.g. course registration" className="h-11 bg-card" />
          <Button type="submit" className="h-11"><Search />Search</Button>
        </form>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {atlas && <Button asChild><a href={atlas} target="_blank" rel="noreferrer">Ask Atlas</a></Button>}
          <Button asChild variant="secondary"><Link href="/guides">Browse guides</Link></Button>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="cats">
        <h2 id="cats" className="text-xl font-semibold">Where students go most</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => {
            const n = guides.filter((g) => g.category === c).length;
            return (
              <Link key={c} href={`/guides?category=${encodeURIComponent(c)}`} className="hover-lift flex items-center justify-between rounded-xl border border-border bg-card p-5">
                <span className="font-medium">{c}</span><span className="text-sm text-muted-foreground">{n} {n === 1 ? 'guide' : 'guides'}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {updates.length > 0 && (
        <section className="mt-14" aria-labelledby="recent">
          <div className="flex items-end justify-between gap-4">
            <h2 id="recent" className="text-xl font-semibold">Recent updates</h2>
            <Link href="/updates" className="inline-flex items-center gap-1 text-sm text-link underline underline-offset-4 hover:no-underline">View all updates <ArrowRight className="size-4" /></Link>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {updates.map((u) => (
              <article key={u.id} className="hover-lift rounded-xl border border-border bg-card p-5">
                <p className="text-xs text-muted-foreground">{fmt(u.created_at.slice(0, 10))}</p>
                <h3 className="mt-1 font-medium">{u.title}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{u.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="mt-14" aria-labelledby="labels">
        <h2 id="labels" className="text-xl font-semibold">How we label information</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {labels.map((l) => (
            <li key={l.status} className="rounded-xl border border-border bg-card p-5"><StatusBadge status={l.status} /><p className="mt-3 text-sm text-muted-foreground">{l.text}</p></li>
          ))}
        </ul>
      </section>
    </PageShell>
  );
}
