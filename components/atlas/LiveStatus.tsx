'use client';
import { Archive, CircleX, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STALE_DAYS, statusOf, type St } from '@/lib/status';
import { StatusBadge } from './StatusBadge';

// Pages can be served from the offline cache days or weeks after they were built. The status the server printed
// would then be out of date, so the browser re-checks it against today's date. The first render uses the
// server value, so there is no hydration mismatch.
// A status an editor set by hand (override) never changes with the date.
export function useLiveStatus(server: St, lastVerified: string | null, validUntil?: string | null, override?: St | null): St {
  const [s, setS] = useState<St>(server);
  useEffect(() => setS(statusOf(lastVerified, validUntil, override)), [lastVerified, validUntil, override, server]);
  return s;
}

type LiveProps = { status: St; lastVerified: string | null; validUntil?: string | null; override?: St | null };

export function LiveStatusBadge({ status, lastVerified, validUntil, override, className }: LiveProps & { className?: string }) {
  return <StatusBadge status={useLiveStatus(status, lastVerified, validUntil, override)} className={className} />;
}

export function GuideStatusBanner({ status, lastVerified, validUntil, override }: LiveProps) {
  const s = useLiveStatus(status, lastVerified, validUntil, override);
  const banner = {
    review: { cls: 'border-review-border bg-review-bg text-review-text', Icon: TriangleAlert, text: 'This guide needs review. Confirm on the official page before you act.' },
    expired: { cls: 'border-expired-border bg-expired-bg text-expired-text', Icon: CircleX, text: override === 'expired' ? 'An editor has marked this guide as expired. Confirm current information on the official page before you act.' : `This guide has not been re-checked in over ${STALE_DAYS} days. Confirm on the official page before you act.` },
    closed: { cls: 'border-border bg-muted text-muted-foreground', Icon: Archive, text: 'This guide is closed. The window it describes has ended. Check the official source for the next date.' },
  }[s as 'review' | 'expired' | 'closed'];
  if (!banner) return null;
  return (
    <div role="note" className={`mt-6 flex gap-3 rounded-xl border p-4 text-sm ${banner.cls}`}>
      <banner.Icon className="size-5 shrink-0" />
      <p>{banner.text}</p>
    </div>
  );
}
