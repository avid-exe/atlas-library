import Link from 'next/link';
import { Search } from 'lucide-react';
import { DepartmentPicker } from '@/components/atlas/DepartmentPicker';
import { CategoryGrid, RecentUpdates } from '@/components/atlas/DeptContent';
import { PageShell } from '@/components/atlas/Layout';
import { StatusBadge } from '@/components/atlas/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getDepartments, getGuides, getUpdates } from '@/lib/db';
import { STALE_DAYS } from '@/lib/status';

export const revalidate = 300;

export default async function Home() {
  const [guides, updates, departments] = await Promise.all([getGuides(), getUpdates(), getDepartments()]);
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
        <DepartmentPicker departments={departments} className="mt-6 flex flex-col items-center [&>div]:justify-center" />
      </section>

      <section className="mt-8" aria-labelledby="cats">
        <h2 id="cats" className="text-xl font-semibold">Where students go most</h2>
        <CategoryGrid items={guides.map((g) => ({ category: g.category, departments: g.departments ?? [] }))} />
      </section>

      <RecentUpdates updates={updates} />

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
