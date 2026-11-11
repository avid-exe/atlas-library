'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Download, Moon, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LogoMark } from './LogoMark';

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains('dark')), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('atlas-theme', next ? 'dark' : 'light'); } catch {}
  };
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

type InstallPrompt = Event & { prompt: () => Promise<void> };

// Shown only when the browser says the app can be installed (it fires beforeinstallprompt).
function InstallButton() {
  const [evt, setEvt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as InstallPrompt); };
    const onInstalled = () => setEvt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);
  if (!evt) return null;
  return (
    <Button variant="secondary" size="sm" onClick={async () => { const e = evt; setEvt(null); await e.prompt(); }}>
      <Download />Install app
    </Button>
  );
}

const NAV = [['/guides', 'Guides'], ['/updates', 'Updates'], ['/sources', 'Sources']];
const MORE = [['/notifications', 'Notifications'], ['/feedback', 'Feedback'], ['/about', 'About']];

// A small disclosure menu: Enter or Space opens it, Escape closes it and returns focus to the button,
// and it also closes on outside click and when you go to another page.
function MoreMenu({ path }: { path: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const active = MORE.some(([href]) => path.startsWith(href));
  return (
    <div ref={wrap} className="relative">
      <button
        ref={button} type="button" aria-expanded={open} aria-controls="more-menu" onClick={() => setOpen((o) => !o)}
        className={cn('inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm sm:px-3 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', active && 'bg-muted font-medium text-foreground')}
      >
        More<ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        <ul id="more-menu" className="absolute right-0 z-50 mt-1 w-44 rounded-lg border border-border bg-popover p-1 shadow-md">
          {MORE.map(([href, name]) => (
            <li key={href}>
              <Link href={href} aria-current={path.startsWith(href) ? 'page' : undefined} className={cn('block rounded-md px-3 py-2 text-sm hover:bg-muted', path.startsWith(href) && 'font-medium')}>{name}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur not-print">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 rounded-lg font-semibold"><LogoMark />Atlas Library</Link>
        <nav aria-label="Main" className="order-3 -mx-2 flex w-full flex-wrap gap-0.5 sm:order-none sm:mx-0 sm:ml-auto sm:w-auto">
          {NAV.map(([href, name]) => (
            <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}
              className={cn('rounded-lg px-2 py-2 text-sm sm:px-3 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', path.startsWith(href) && 'bg-muted font-medium text-foreground')}>
              {name}
            </Link>
          ))}
          <MoreMenu path={path} />
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:ml-0"><InstallButton /><ThemeToggle /></div>
      </div>
    </header>
  );
}
