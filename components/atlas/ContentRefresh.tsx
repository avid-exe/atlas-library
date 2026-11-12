'use client';
import { useEffect, startTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';

// Refresh server content, not the document: scroll, search state and draft inputs survive.
export function ContentRefresh() {
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    if (!(path === '/' || path === '/guides' || path.startsWith('/guides/') || path === '/updates' || path === '/sources')) return;
    let version: string | null = null;
    let stopped = false;
    let inFlight = false;
    let controller: AbortController | null = null;
    async function check() {
      if (stopped || inFlight || document.visibilityState !== 'visible' || !navigator.onLine) return;
      inFlight = true;
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 7000);
      try {
        // Anonymous requests can share the short CDN cache across visitors.
        const r = await fetch('/api/content-version', { credentials: 'omit', signal: controller.signal });
        if (!r.ok) return;
        const data = await r.json();
        if (stopped || typeof data.version !== 'string') return;
        if (version !== data.version) {
          version = data.version;
          startTransition(() => router.refresh());
        }
      } catch { /* Keep the page usable when the connection drops. */ }
      finally { clearTimeout(timeout); inFlight = false; }
    }
    void check();
    const timer = setInterval(check, 5000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      stopped = true;
      controller?.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, [path, router]);
  return null;
}
