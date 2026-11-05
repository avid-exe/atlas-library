'use client';
import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { Guide } from '@/lib/data';
import { searchGuides } from '@/lib/search';
import { Chip } from './Chip';
import { GuideCard } from './GuideCard';

export function GuidesBrowser({ guides, initialQ, initialCat }: { guides: Guide[]; initialQ: string; initialCat: string }) {
  const [q, setQ] = useState(initialQ);
  const [cat, setCat] = useState<string | null>(initialCat || null);
  const sent = useRef(new Set<string>());
  const categories = Array.from(new Set(guides.map((g) => g.category)));
  const term = q.trim();
  const base = guides.filter((g) => !cat || g.category === cat);
  const list = term ? searchGuides(base, term) : base;

  // Sync state to URL search parameters for shareable and bookmarkable links
  useEffect(() => {
    const params = new URLSearchParams();
    if (term) params.set('q', term);
    if (cat) params.set('category', cat);
    const qs = params.toString();
    const newUrl = qs ? `?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', newUrl);
  }, [term, cat]);

  // Record searches that returned zero results (debounced)
  useEffect(() => {
    const t = term.toLowerCase();
    if (list.length || t.length < 3 || sent.current.has(t)) return;
    const id = setTimeout(() => {
      sent.current.add(t);
      fetch('/api/search-miss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: t }),
      }).catch(() => {});
    }, 1500);
    return () => clearTimeout(id);
  }, [term, list.length]);

  const clearAll = () => {
    setQ('');
    setCat(null);
  };

  return (
    <>
      <div className="relative max-w-md">
        <label htmlFor="guide-search" className="sr-only">Search guides</label>
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
          <Search className="size-4" />
        </div>
        <Input
          id="guide-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search guides (e.g., hostel, clearance, fee)..."
          className="h-11 pl-9 pr-8 bg-card"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ('')}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
            aria-label="Clear search input"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
        <Chip active={!cat} onClick={() => setCat(null)}>All categories</Chip>
        {categories.map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
            {c}
          </Chip>
        ))}
        {(q || cat) && (
          <Button variant="ghost" size="sm" onClick={clearAll} className="h-8 text-xs text-muted-foreground hover:text-foreground">
            Reset filters
          </Button>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
        <span>{list.length} {list.length === 1 ? 'guide' : 'guides'} found</span>
      </div>

      {list.length ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((g) => (
            <GuideCard key={g.slug} guide={g} />
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-xl border border-dashed border-border p-8 text-center">
          <p className="font-medium text-foreground">No guides match your search</p>
          <p className="mt-1 text-sm text-muted-foreground">
            We have recorded your search for &ldquo;{term}&rdquo; so the editorial team can publish a verified guide for it.
          </p>
          <Button variant="secondary" size="sm" onClick={clearAll} className="mt-4">
            View all guides
          </Button>
        </div>
      )}
    </>
  );
}
