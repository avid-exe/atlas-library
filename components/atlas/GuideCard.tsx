import Link from 'next/link';
import type { Guide } from '@/lib/data';
import { fmt, statusOf, type St } from '@/lib/status';
import { LiveStatusBadge } from './LiveStatus';
import { NeutralBadge } from './StatusBadge';

// `status` is the value the server computed. Client components must pass it so server and browser render the same HTML.
export function GuideCard({ guide, status, forYourDept }: { guide: Guide; status?: St; forYourDept?: boolean }) {
  const lv = guide.source.lastVerified;
  return (
    <Link href={`/guides/${guide.slug}`} className="hover-lift flex flex-col rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{guide.category}</span>
        <LiveStatusBadge status={status ?? statusOf(lv, guide.validUntil)} lastVerified={lv} validUntil={guide.validUntil} />
      </div>
      <h3 className="mt-3 font-semibold leading-snug">{guide.title}</h3>
      <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{guide.summary}</p>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{lv ? `Last verified: ${fmt(lv)}` : 'Not yet verified'}</p>
        {forYourDept && <NeutralBadge>For your department</NeutralBadge>}
      </div>
    </Link>
  );
}
