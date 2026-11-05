export type St = 'verified' | 'review' | 'expired' | 'closed';
export const STALE_DAYS = 90; // not re-verified within this many days = Expired
export const label: Record<St, string> = { verified: 'Verified', review: 'Needs review', expired: 'Expired', closed: 'Closed' };

const todayStr = () => new Date().toISOString().slice(0, 10);
// validUntil in the past = Closed (e.g. an application window that has ended)
export function statusOf(d: string | null, validUntil?: string | null): St {
  if (validUntil && validUntil < todayStr()) return 'closed';
  if (!d) return 'review';
  return (Date.now() - new Date(d).getTime()) / 86_400_000 > STALE_DAYS ? 'expired' : 'verified';
}
export const daysLeft = (d: string | null) => (d ? Math.ceil(STALE_DAYS - (Date.now() - new Date(d).getTime()) / 86_400_000) : null);
export const fmt = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'Not yet verified';
