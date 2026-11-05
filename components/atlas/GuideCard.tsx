import Link from 'next/link';
import type { Guide } from '@/lib/data';
import { fmt, statusOf } from '@/lib/status';
import { StatusBadge } from './StatusBadge';

export function GuideCard({ guide }: { guide: Guide }) {
  const lv = guide.source.lastVerified;
  return (
    <Link href={`/guides/${guide.slug}`} className="hover-lift flex flex-col rounded-xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{guide.category}</span>
        <StatusBadge status={statusOf(lv, guide.validUntil)} />
      </div>
      <h3 className="mt-3 font-semibold leading-snug">{guide.title}</h3>
      <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{guide.summary}</p>
      <p className="mt-4 text-xs text-muted-foreground">{lv ? `Last verified: ${fmt(lv)}` : 'Not yet verified'}</p>
    </Link>
  );
}
