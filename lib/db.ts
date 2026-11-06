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

// Admin sessions live in lib/admin-auth.ts; re-exported here so existing imports keep working.
export { getAdmin, isAdmin } from './admin-auth';

type Row = {
  slug: string; title: string; category: string; summary: string; steps: string[]; mistakes: string[]; images: Guide['images'];
  source_title: string; source_owner: string; source_url: string; last_verified: string | null;
  key_facts: Guide['keyFacts']; troubleshooting: Guide['troubleshooting']; related: string[]; valid_until: string | null;
  departments: string[] | null;
};

const toGuide = (r: Row): Guide => ({
  slug: r.slug, title: r.title, category: r.category, summary: r.summary,
  steps: r.steps ?? [], mistakes: r.mistakes ?? [], images: r.images ?? [],
  keyFacts: r.key_facts ?? [], troubleshooting: r.troubleshooting ?? [], related: r.related ?? [], validUntil: r.valid_until, departments: r.departments ?? [],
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

export type Update = { id: string; title: string; body: string; source_url: string | null; created_at: string; departments: string[] };
export async function getUpdates(): Promise<Update[]> {
  if (!dbOn) return [];
  try {
    const r = await fetch(`${SB}/rest/v1/announcements?active=eq.true&select=*&order=created_at.desc&limit=30`, {
      headers: { ...sbHeaders(), 'Content-Type': 'application/json' },
      next: { revalidate: 300, tags: ['updates'] },
    });
    const rows: Update[] = r.ok ? await r.json() : [];
    return rows.map((u) => ({ ...u, departments: u.departments ?? [] }));
  } catch {
    return [];
  }
}

export type Department = { id: string; name: string; faculty: string };
export async function getDepartments(): Promise<Department[]> {
  if (!dbOn) return [];
  try {
    const r = await fetch(`${SB}/rest/v1/departments?select=id,name,faculty&order=faculty,name`, {
      headers: { ...sbHeaders(), 'Content-Type': 'application/json' },
      next: { revalidate: 300, tags: ['departments'] },
    });
    return r.ok ? await r.json() : [];
  } catch {
    return [];
  }
}
