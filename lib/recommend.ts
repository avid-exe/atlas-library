// Recommended guides on an update. Pure helpers with no value imports, so they can be unit tested.
import type { Guide } from './data';
import type { St } from './status';

export const MAX_RECOMMENDED = 3;
const SLUG_RE = /^[a-z0-9-]{1,100}$/;

// Server-side clean-up for a slug list coming from the admin editor.
export function cleanGuideSlugs(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return Array.from(new Set(v.filter((x): x is string => typeof x === 'string' && SLUG_RE.test(x)))).slice(0, MAX_RECOMMENDED);
}

export type RecGuide = { slug: string; title: string; category: string; status: St; lastVerified: string | null; validUntil: string | null; statusOverride: St | null };
type StatusFn = (lastVerified: string | null, validUntil?: string | null, override?: St | null) => St;
export type WithRecommended<T> = T & { recommended: RecGuide[] };

// Only guides that are currently published (getGuides only returns published ones) are shown.
// A guide that was unpublished or deleted after the update was written is skipped without any message.
export function resolveRecommended(slugs: unknown, guides: Guide[], statusOf: StatusFn): RecGuide[] {
  const out: RecGuide[] = [];
  for (const slug of cleanGuideSlugs(slugs)) {
    const g = guides.find((x) => x.slug === slug);
    if (!g) continue;
    out.push({ slug: g.slug, title: g.title, category: g.category, status: statusOf(g.source.lastVerified, g.validUntil, g.statusOverride), lastVerified: g.source.lastVerified, validUntil: g.validUntil ?? null, statusOverride: g.statusOverride ?? null });
  }
  return out;
}

export function withRecommended<T extends { recommended_guides?: string[] | null }>(
  updates: T[], guides: Guide[], statusOf: StatusFn,
): WithRecommended<T>[] {
  return updates.map((u) => ({ ...u, recommended: resolveRecommended(u.recommended_guides, guides, statusOf) }));
}

// An update with exactly one recommended guide opens that guide when its notification is tapped.
export const notificationPath = (slugs: unknown, publishedSlugs: string[]): string | null => {
  const clean = cleanGuideSlugs(slugs);
  return clean.length === 1 && publishedSlugs.includes(clean[0]) ? `/guides/${clean[0]}` : null;
};
