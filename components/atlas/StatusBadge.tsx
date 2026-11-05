import { ShieldCheck, TriangleAlert, CircleX, Archive } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { St } from '@/lib/status';

const config = {
  verified: { label: 'Verified', Icon: ShieldCheck, cls: 'bg-verified-bg border-verified-border text-verified-text' },
  review: { label: 'Needs review', Icon: TriangleAlert, cls: 'bg-review-bg border-review-border text-review-text' },
  expired: { label: 'Expired', Icon: CircleX, cls: 'bg-expired-bg border-expired-border text-expired-text' },
  closed: { label: 'Closed', Icon: Archive, cls: 'bg-muted border-border text-muted-foreground' },
} as const;

export function StatusBadge({ status, className }: { status: St; className?: string }) {
  const { label, Icon, cls } = config[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium', cls, className)}>
      <Icon className="size-3.5" aria-hidden="true" />{label}
    </span>
  );
}

export function NeutralBadge({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">{children}</span>;
}
