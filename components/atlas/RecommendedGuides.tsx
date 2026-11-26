import Link from 'next/link';
import type { RecGuide } from '@/lib/recommend';
import { cn } from '@/lib/utils';
import { LiveStatusBadge } from './LiveStatus';

// Cards for the guides an update recommends. The list is already filtered on the server, so a guide that was
// unpublished or deleted never reaches this component. Nothing is shown when the list is empty.
export function RecommendedGuides({ guides, className }: { guides: RecGuide[]; className?: string }) {
  if (!guides.length) return null;
  return (
    <div className={cn('mt-4', className)}>
      <p className="text-xs font-medium text-muted-foreground">Recommended {guides.length === 1 ? 'guide' : 'guides'}</p>
      <ul className="mt-2 grid gap-2">
        {guides.map((g) => (
          <li key={g.slug}>
            <Link href={`/guides/${g.slug}`} className="hover-lift flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background p-3">
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">{g.category}</span>
                <span className="block font-medium leading-snug">{g.title}</span>
              </span>
              <LiveStatusBadge status={g.status} lastVerified={g.lastVerified} validUntil={g.validUntil} override={g.statusOverride} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
