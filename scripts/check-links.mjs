// Weekly check that every guide's official link still opens. Run by .github/workflows/link-check.yml.
const { SUPABASE_URL: URL_, SUPABASE_SERVICE_KEY: KEY } = process.env;
if (!URL_ || !KEY) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_KEY'); process.exit(2); }
const h = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; AtlasLibraryLinkCheck/1.0)' };

async function open(url) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const r = await fetch(url, { method, redirect: 'follow', signal: AbortSignal.timeout(20000), headers: UA });
      if (r.status < 400 || r.status === 401 || r.status === 403) return true; // 401/403: login-protected pages still exist
    } catch {}
  }
  return false;
}

const res = await fetch(`${URL_}/rest/v1/guides?published=eq.true&select=slug,source_url`, { headers: h });
const guides = await res.json();
const dead = [];
for (const g of guides) {
  if (!g.source_url || g.source_url.includes('REPLACE-ME')) continue;
  const ok = await open(g.source_url);
  if (!ok) dead.push(`${g.slug}: ${g.source_url}`);
  await fetch(`${URL_}/rest/v1/guides?slug=eq.${encodeURIComponent(g.slug)}`, { method: 'PATCH', headers: h, body: JSON.stringify({ link_ok: ok, link_checked_at: new Date().toISOString() }) });
}
console.log(dead.length ? `Broken links:\n${dead.join('\n')}` : 'All links open.');
process.exit(dead.length ? 1 : 0);
