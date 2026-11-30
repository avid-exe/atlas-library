// Atlas Library service worker. Hand-written, no libraries.
//  - Page navigations: network first, saved copy as fallback (so visited pages open offline).
//  - Static assets: stale-while-revalidate.
//  - Never cached: /api/* and /admin.
//  - Push notifications for urgent notices; tapping one opens /updates, or the recommended guide when an update has exactly one.
// Bump VERSION whenever this file's caching rules change. Old caches are deleted on activate.
const VERSION = 'atlas-v4';
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;
const IMAGES = `${VERSION}-images`;
const LIMITS = { [PAGES]: 40, [ASSETS]: 80, [IMAGES]: 50 };
const WARM = ['/', '/guides', '/updates', '/sources', '/settings', '/about', '/feedback'];
const OFFLINE = '/offline';
const SLOW_MS = 6000; // with a saved copy available, give up on a slow network after this long

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const pages = await caches.open(PAGES);
    const assets = await caches.open(ASSETS);
    await save(OFFLINE, pages, assets); // required: if this fails the install is retried later
    await Promise.all(WARM.map((u) => save(u, pages, assets).catch(() => {})));
    await self.skipWaiting();
  })());
});

// Saves a page and the static files it needs, so it still looks right the first time it is opened offline.
async function save(url, pages, assets) {
  const res = await fetch(new Request(url, { cache: 'reload' }));
  if (!res.ok || res.redirected) throw new Error('Could not save ' + url);
  await pages.put(url, res.clone());
  const html = await res.text();
  const found = new Set(html.match(/\/_next\/static\/[^"'\\\s)<>]+/g) || []);
  await Promise.all([...found].map((a) => assets.add(a).catch(() => {})));
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([PAGES, ASSETS, IMAGES]);
    for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Oldest entries go first once a cache is over its limit. The offline page is never removed.
async function trim(name) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  let extra = keys.length - LIMITS[name];
  for (const req of keys) {
    if (extra <= 0) break;
    if (new URL(req.url).pathname === OFFLINE) continue;
    await cache.delete(req);
    extra--;
  }
}

const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), ms));

async function pageRequest(event) {
  const req = event.request;
  const cache = await caches.open(PAGES);
  const saved = (await cache.match(req)) || (await cache.match(req, { ignoreSearch: true }));
  try {
    const res = await (saved ? Promise.race([fetch(req), timeout(SLOW_MS)]) : fetch(req));
    // Redirects cannot be replayed to a navigation, so they are not saved.
    if (res.ok && res.type === 'basic' && !res.redirected) {
      event.waitUntil(cache.put(req, res.clone()).then(() => trim(PAGES)));
    }
    return res;
  } catch {
    return saved || (await cache.match(OFFLINE)) || Response.error();
  }
}

async function assetRequest(event) {
  const req = event.request;
  const cache = await caches.open(ASSETS);
  const saved = await cache.match(req);
  const fresh = fetch(req)
    .then((res) => {
      if (res.ok && res.status === 200) event.waitUntil(cache.put(req, res.clone()).then(() => trim(ASSETS)));
      return res;
    })
    .catch(() => null);
  if (saved) { event.waitUntil(fresh); return saved; }
  return (await fresh) || Response.error();
}

// Guide images live in Supabase Storage (another origin). They are fetched with CORS so we can check they loaded
// before saving them. Opaque responses are never saved.
async function imageRequest(event) {
  const url = event.request.url;
  const cache = await caches.open(IMAGES);
  const saved = await cache.match(url);
  const fresh = fetch(url, { mode: 'cors', credentials: 'omit' })
    .then((res) => {
      if (!res.ok) return null;
      event.waitUntil(cache.put(url, res.clone()).then(() => trim(IMAGES)));
      return res;
    })
    .catch(() => null);
  if (saved) { event.waitUntil(fresh); return saved; }
  return (await fresh) || fetch(event.request).catch(() => Response.error());
}

const isAsset = (url, req) =>
  url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') ||
  url.pathname === '/logo-mark.svg' || ['style', 'script', 'font', 'image'].includes(req.destination);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) {
    if (req.destination === 'image' && url.pathname.includes('/storage/v1/object/public/')) event.respondWith(imageRequest(event));
    return;
  }
  // Never cached: the API and the admin area.
  if (url.pathname.startsWith('/api/') || url.pathname === '/admin' || url.pathname.startsWith('/admin/')) {
    if (req.mode === 'navigate') event.respondWith(fetch(req).catch(async () => (await caches.match(OFFLINE)) || Response.error()));
    return;
  }
  // Next.js in-app navigation requests are left alone. If they fail offline, Next reloads the page normally,
  // and that full page load is served from the saved copy.
  if (req.headers.get('RSC') || req.headers.has('Next-Router-Prefetch') || url.searchParams.has('_rsc')) return;

  if (req.mode === 'navigate') event.respondWith(pageRequest(event));
  else if (isAsset(url, req)) event.respondWith(assetRequest(event));
});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch {}
  const title = typeof data.title === 'string' && data.title ? data.title : 'Atlas Library';
  const body = typeof data.body === 'string' && data.body ? data.body : 'There is a new notice for students.';
  // Browsers require every push to show a notification, so this always shows one.
  // Only same-site guides and Settings are accepted. Anything else opens /updates.
  const url = typeof data.url === 'string' && /^\/(settings|guides\/[a-z0-9-]{1,100})$/.test(data.url) ? data.url : '/updates';
  event.waitUntil(self.registration.showNotification(title, {
    body, tag: data.tag === 'atlas-device-test' ? 'atlas-device-test' : 'atlas-update', renotify: true, data: { url },
    icon: '/icons/icon-192.png', badge: '/icons/badge-96.png',
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const d = event.notification.data;
    const path = d && typeof d.url === 'string' && /^\/(updates|settings|guides\/[a-z0-9-]{1,100})$/.test(d.url) ? d.url : '/updates';
    const target = new URL(path, self.location.origin).href;
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = open.find((c) => c.url === target);
    if (same) return same.focus();
    for (const c of open) {
      try { return await (await c.navigate(target)).focus(); } catch {}
    }
    return self.clients.openWindow(target);
  })());
});
