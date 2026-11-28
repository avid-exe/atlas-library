import Link from 'next/link';
import type { Guide } from '@/lib/data';
import { fmt, statusOf, type St } from '@/lib/status';
import { LiveStatusBadge } from './LiveStatus';
import { NeutralBadge } from './StatusBadge';

// `status` is the value the server computed. Client components must pass it so server and browser render the same HTML.
export function GuideCard({ guide, status, label }: { guide: Guide; status?: St; label?: string | null }) {
  const lv = guide.source.lastVerified;
  return (
    <Link href={`/guides/${guide.slug}`} className="hover-lift flex h-full min-w-0 flex-col rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{guide.category}</span>
        <LiveStatusBadge status={status ?? statusOf(lv, guide.validUntil, guide.statusOverride)} lastVerified={lv} validUntil={guide.validUntil} override={guide.statusOverride} />
      </div>
      <h3 className="mt-3 font-semibold leading-snug">{guide.title}</h3>
      <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{guide.summary}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{lv ? `Last source check: ${fmt(lv)}` : 'No source check recorded'}</p>
        {label && <NeutralBadge>{label}</NeutralBadge>}
      </div>
    </Link>
  );
}
