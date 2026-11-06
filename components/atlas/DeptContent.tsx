'use client';
import Link from 'next/link';
import { ArrowRight, ExternalLink } from 'lucide-react';
import type { Update } from '@/lib/db';
import { isForDepartment, visibleFor } from '@/lib/department';
import { fmt } from '@/lib/status';
import { useDepartment } from '@/lib/use-department';
import { NeutralBadge } from './StatusBadge';

// Home page "Where students go most": counts follow the student's department.
export function CategoryGrid({ items }: { items: { category: string; departments: string[] }[] }) {
  const dept = useDepartment();
  const visible = items.filter((i) => visibleFor(i, dept));
  const categories = Array.from(new Set(visible.map((i) => i.category)));
  if (!categories.length) return <p className="mt-4 text-sm text-muted-foreground">No guides for your department yet.</p>;
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((c) => {
        const n = visible.filter((i) => i.category === c).length;
        return (
          <Link key={c} href={`/guides?category=${encodeURIComponent(c)}`} className="hover-lift flex items-center justify-between rounded-xl border border-border bg-card p-5">
            <span className="font-medium">{c}</span><span className="text-sm text-muted-foreground">{n} {n === 1 ? 'guide' : 'guides'}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function RecentUpdates({ updates }: { updates: Update[] }) {
  const dept = useDepartment();
  const list = updates.filter((u) => visibleFor(u, dept)).slice(0, 3);
  if (!list.length) return null;
  return (
    <section className="mt-14" aria-labelledby="recent">
      <div className="flex items-end justify-between gap-4">
        <h2 id="recent" className="text-xl font-semibold">Recent updates</h2>
        <Link href="/updates" className="inline-flex items-center gap-1 text-sm text-link underline underline-offset-4 hover:no-underline">View all updates <ArrowRight className="size-4" /></Link>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {list.map((u) => (
          <article key={u.id} className="hover-lift rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs text-muted-foreground">{fmt(u.created_at.slice(0, 10))}</p>
              {isForDepartment(u, dept) && <NeutralBadge>For your department</NeutralBadge>}
            </div>
            <h3 className="mt-1 font-medium">{u.title}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{u.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function UpdatesList({ updates }: { updates: Update[] }) {
  const dept = useDepartment();
  const list = updates.filter((u) => visibleFor(u, dept));
  if (!list.length) return <p className="text-muted-foreground">{updates.length && dept ? 'No updates for your department yet.' : 'No updates yet.'}</p>;
  return (
    <ul className="space-y-3">
      {list.map((u) => (
        <li key={u.id} className="hover-lift rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-muted-foreground">{fmt(u.created_at.slice(0, 10))}</p>
            {isForDepartment(u, dept) && <NeutralBadge>For your department</NeutralBadge>}
          </div>
          <h2 className="mt-1 font-semibold">{u.title}</h2>
          <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">{u.body}</p>
          {u.source_url && (
            <a href={u.source_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-link underline underline-offset-4 hover:no-underline">Open official source <ExternalLink className="size-3.5" /></a>
          )}
        </li>
      ))}
    </ul>
  );
}
