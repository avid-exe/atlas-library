'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Download, Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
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

export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur not-print">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 rounded-lg font-semibold"><LogoMark />Atlas Library</Link>
        <nav aria-label="Main" className="order-3 -mx-3 flex w-full gap-1 sm:order-none sm:mx-0 sm:ml-auto sm:w-auto">
          {NAV.map(([href, name]) => (
            <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}
              className={cn('rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', path.startsWith(href) && 'font-medium text-foreground')}>
              {name}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:ml-0"><InstallButton /><ThemeToggle /></div>
      </div>
    </header>
  );
}
