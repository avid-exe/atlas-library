'use client';
import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type { Guide } from '@/lib/data';
import { audienceFirst, matchLabel, matchOf, visibleFor } from '@/lib/audience';
import { searchGuides } from '@/lib/search';
import type { St } from '@/lib/status';
import { useChoice } from '@/lib/use-audience';
import { Chip } from './Chip';
import { GuideCard } from './GuideCard';
import { TurnstileWidget } from './TurnstileWidget';
import { clearTurnstileToken, getTurnstileToken, useTurnstileToken } from '@/lib/turnstile-token';

export function GuidesBrowser({ guides, statuses, initialQ, initialCat }: { guides: Guide[]; statuses: Record<string, St>; initialQ: string; initialCat: string }) {
  const [q, setQ] = useState(initialQ);
  const [cat, setCat] = useState<string | null>(initialCat || null);
  const sent = useRef(new Set<string>());
  const token = useTurnstileToken();
  const choice = useChoice();
  // With a faculty or department chosen: guides for everyone plus that faculty's and department's. Otherwise everything.
  const visible = guides.filter((g) => visibleFor(g, choice));
  const categories = Array.from(new Set(visible.map((g) => g.category)));
  const activeCat = cat && categories.includes(cat) ? cat : null;
  const term = q.trim();
  const base = visible.filter((g) => !activeCat || g.category === activeCat);
  const list = term ? searchGuides(base, term) : audienceFirst(base, choice);

  // Sync state to URL search parameters for shareable and bookmarkable links
  useEffect(() => {
    const params = new URLSearchParams();
    if (term) params.set('q', term);
    if (activeCat) params.set('category', activeCat);
    const qs = params.toString();
    const newUrl = qs ? `?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', newUrl);
  }, [term, activeCat]);

  // Record searches that returned zero results (debounced)
  useEffect(() => {
    const t = term.toLowerCase();
    if (list.length || t.length < 3 || sent.current.has(t) || !token) return;
    const id = setTimeout(() => {
      sent.current.add(t);
      const currentToken = getTurnstileToken();
      fetch('/api/search-miss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: t, turnstileToken: currentToken }),
      })
        .then((r) => {
          if (!r.ok) { sent.current.delete(t); if (r.status === 403) clearTurnstileToken(); }
        })
        .catch(() => { sent.current.delete(t); clearTurnstileToken(); });
    }, 1500);
    return () => clearTimeout(id);
  }, [term, list.length, token]);

  const clearAll = () => {
    setQ('');
    setCat(null);
  };

  return (
    <>
      <div className="relative max-w-sm">
        <label htmlFor="guide-search" className="sr-only">Search guides</label>
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-muted-foreground">
          <Search className="size-4" />
        </div>
        <Input
          id="guide-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search guides (e.g., hostel, clearance, fee)..."
          className="h-9 pl-9 pr-8 bg-card"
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
        <Chip active={!activeCat} onClick={() => setCat(null)}>All categories</Chip>
        {categories.map((c) => (
          <Chip key={c} active={activeCat === c} onClick={() => setCat(c)}>
            {c}
          </Chip>
        ))}
        {(q || activeCat) && (
          <Button variant="ghost" size="sm" onClick={clearAll} className="h-8 text-xs text-muted-foreground hover:text-foreground">
            Reset filters
          </Button>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
        <span>{list.length} {list.length === 1 ? 'guide' : 'guides'} found</span>
      </div>

      <TurnstileWidget action="search_miss" />

      {list.length ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((g) => (
            <GuideCard key={g.slug} guide={g} status={statuses[g.slug]} label={matchLabel(matchOf(g, choice))} />
          ))}
        </div>
      ) : (
        <div className="mt-10 rounded-xl border border-dashed border-border p-8 text-center">
          <p className="font-medium text-foreground">No guides match your search</p>
          {term && (
            <p className="mt-1 text-sm text-muted-foreground">
              We have recorded your search for &ldquo;{term}&rdquo; so the editorial team can publish a verified guide for it.
            </p>
          )}
          <Button variant="secondary" size="sm" onClick={clearAll} className="mt-4">
            View all guides
          </Button>
        </div>
      )}
    </>
  );
}
