import { cookies } from 'next/headers';
import { createHash, createHmac, timingSafeEqual } from 'crypto';
import { guides as seed, type Guide } from './data';

const SB = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_KEY;
export const dbOn = !!(SB && KEY);
export const SB_URL = SB;
export const sbHeaders = () => ({ apikey: KEY!, Authorization: `Bearer ${KEY}` });

export function sb(path: string, init: RequestInit = {}) {
  return fetch(`${SB}/rest/v1/${path}`, {
    cache: 'no-store', ...init,
    headers: { ...sbHeaders(), 'Content-Type': 'application/json', ...(init.headers as object) },
  });
}

const secretKey = () => (process.env.ADMIN_PASSWORD ?? '') + ':' + (process.env.IP_SALT ?? '');

export const makeToken = () => {
  const ts = Date.now().toString();
  const sig = createHmac('sha256', secretKey()).update(`atlas-admin:${ts}`).digest('hex');
  return `${ts}.${sig}`;
};

export async function isAdmin() {
  if (!process.env.ADMIN_PASSWORD) return false;
  const val = (await cookies()).get('atlas_admin')?.value ?? '';
  if (!val) return false;

  // Timestamped HMAC token verification
  if (val.includes('.')) {
    const [tsStr, sig] = val.split('.');
    const ts = parseInt(tsStr, 10);
    // 7-day expiration window, and guard against future timestamps (>1 min in future)
    if (isNaN(ts) || Date.now() - ts > 7 * 24 * 60 * 60 * 1000 || ts > Date.now() + 60_000) {
      return false;
    }
    const expected = createHmac('sha256', secretKey()).update(`atlas-admin:${tsStr}`).digest('hex');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  // Fallback to legacy static token
  const legacy = createHash('sha256').update('atlas-admin:' + (process.env.ADMIN_PASSWORD ?? '') + (process.env.IP_SALT ?? '')).digest('hex');
  const a = Buffer.from(val);
  const b = Buffer.from(legacy);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Row = {
  slug: string; title: string; category: string; summary: string; steps: string[]; mistakes: string[]; images: Guide['images'];
  source_title: string; source_owner: string; source_url: string; last_verified: string | null;
  key_facts: Guide['keyFacts']; troubleshooting: Guide['troubleshooting']; related: string[]; valid_until: string | null;
};

const toGuide = (r: Row): Guide => ({
  slug: r.slug, title: r.title, category: r.category, summary: r.summary,
  steps: r.steps ?? [], mistakes: r.mistakes ?? [], images: r.images ?? [],
  keyFacts: r.key_facts ?? [], troubleshooting: r.troubleshooting ?? [], related: r.related ?? [], validUntil: r.valid_until,
  source: { title: r.source_title, owner: r.source_owner, url: r.source_url, lastVerified: r.last_verified },
});

// Reads from Supabase (cached for 5 min via ISR tag); falls back to starter guides if empty or unconfigured.
export async function getGuides(): Promise<Guide[]> {
  if (dbOn) {
    try {
      const r = await fetch(`${SB}/rest/v1/guides?published=eq.true&select=*&order=category,title`, {
        headers: { ...sbHeaders(), 'Content-Type': 'application/json' },
        next: { revalidate: 300, tags: ['guides'] },
      });
      if (r.ok) {
        const rows: Row[] = await r.json();
        if (rows.length) return rows.map(toGuide);
      }
    } catch {}
  }
  return seed;
}

export type Update = { id: string; title: string; body: string; source_url: string | null; created_at: string };
export async function getUpdates(): Promise<Update[]> {
  if (!dbOn) return [];
  try {
    const r = await fetch(`${SB}/rest/v1/announcements?active=eq.true&select=*&order=created_at.desc&limit=30`, {
      headers: { ...sbHeaders(), 'Content-Type': 'application/json' },
      next: { revalidate: 300, tags: ['updates'] },
    });
    return r.ok ? await r.json() : [];
  } catch {
    return [];
  }
}
