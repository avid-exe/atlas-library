'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { fmt } from '@/lib/status';

const READ_KEY = 'atlas:read_notifications';
const CACHE_MS = 60_000;

type Item = { id: string; title: string; created_at: string; kind: 'Guide' | 'Update'; href: string };
let cache: { at: number; items: Item[] } | null = null;

function readIds(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(READ_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch { return []; }
}

function isItem(v: unknown): v is Item {
  if (!v || typeof v !== 'object') return false;
  const x = v as Partial<Item>;
  return typeof x.id === 'string' && typeof x.title === 'string' && typeof x.created_at === 'string'
    && (x.kind === 'Guide' || x.kind === 'Update') && typeof x.href === 'string' && x.href.startsWith('/');
}

// A small disclosure menu using the same styling and open/close behaviour as the header's More menu.
export function NotificationBell() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [read, setRead] = useState<string[]>([]);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    setRead(readIds());
    const sync = (event: StorageEvent) => {
      if (event.key === READ_KEY || event.key === null) setRead(readIds());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    let stopped = false;
    let inFlight = false;
    let controller: AbortController | null = null;
    const interval = open ? 5000 : CACHE_MS;
    async function refresh() {
      if (stopped || inFlight || document.visibilityState !== 'visible' || !navigator.onLine) return;
      if (cache && Date.now() - cache.at < interval) { setItems(cache.items); return; }
      inFlight = true;
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 7000);
      try {
        const r = await fetch('/api/notifications', { credentials: 'omit', signal: controller.signal });
        if (!r.ok) return;
        const data = await r.json() as { items?: unknown };
        if (stopped) return;
        const list = (Array.isArray(data.items) ? data.items : [])
          .filter(isItem)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, 8);
        cache = { at: Date.now(), items: list };
        setItems(list);
      } catch { /* Keep existing notifications when the connection drops. */ }
      finally { clearTimeout(timeout); inFlight = false; }
    }
    void refresh();
    const timer = setInterval(refresh, interval);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      stopped = true;
      controller?.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const markRead = (id: string) => {
    setRead((prev) => {
      const next = Array.from(new Set([...prev, id])).slice(-200);
      try { localStorage.setItem(READ_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    setOpen(false);
  };
  // Old reads used the raw announcement id; keep them valid for Update items.
  const isRead = (id: string) => read.includes(id) || (id.startsWith('update:') && read.includes(id.slice(7)));
  const unreadItems = items.filter((i) => !isRead(i.id));
  function markAllRead() {
    const next = Array.from(new Set([...read, ...items.map((item) => item.id)])).slice(-200);
    setRead(next);
    try { localStorage.setItem(READ_KEY, JSON.stringify(next)); } catch {}
  }

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button} type="button" aria-label={unreadItems.length ? `Notifications, ${unreadItems.length} unread` : 'Notifications'} aria-expanded={open} aria-controls="notifications-menu"
        onClick={() => setOpen((o) => !o)}
        className={cn('relative inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm sm:px-3 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', open && 'bg-muted font-medium text-foreground')}
      >
        <Bell className="size-4" aria-hidden="true" />
        {unreadItems.length > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive ring-2 ring-card" aria-hidden="true" />}
      </button>
      {open && (
        <div id="notifications-menu" className="no-scrollbar absolute right-0 z-50 mt-1 max-h-[min(24rem,70vh)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-1.5 shadow-md">
          <div className="flex items-center justify-between gap-2 px-1 pb-1.5">
            <p className="text-xs font-medium">Notifications</p>
            <button type="button" disabled={!unreadItems.length} onClick={markAllRead} className="min-h-8 rounded px-2 text-xs text-link hover:bg-muted disabled:opacity-50">Mark all as read</button>
          </div>
          <ul className="space-y-1.5">
          {unreadItems.length ? unreadItems.map((item) => (
            <li key={item.id}>
              <Link href={item.href} onClick={() => markRead(item.id)} className="block min-w-0 rounded-md border border-border/60 px-2.5 py-2 hover:bg-foreground/[0.035] hover:backdrop-blur-sm transition-colors duration-200">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[10px] leading-4 text-muted-foreground">{fmt(item.created_at.slice(0, 10))}</p>
                  <span className="rounded bg-muted px-1.5 text-[10px] leading-4 text-muted-foreground">{item.kind}</span>
                </div>
                <h3 className="mt-1 break-words text-xs font-medium leading-4">{item.title}</h3>
              </Link>
            </li>
          )) : (
            <li className="px-3 py-2 text-sm text-muted-foreground">
              <p role="status">{items.length ? "You're all caught up." : 'No updates yet.'}</p>
            </li>
          )}
          </ul>
        </div>
      )}
    </div>
  );
}
