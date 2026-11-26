'use client';
import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ThemeSettings() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
    setReady(true);
  }, []);
  function toggle() {
    const next = !document.documentElement.classList.contains('dark');
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('atlas-theme', next ? 'dark' : 'light'); } catch {}
  }
  return (
    <section aria-labelledby="appearance" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 id="appearance" className="font-semibold">Appearance</h2>
        <p className="mt-1 text-sm text-muted-foreground">Choose light or dark mode for this device.</p>
      </div>
      <Button variant="secondary" onClick={toggle} disabled={!ready} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
        {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        {dark ? 'Use light mode' : 'Use dark mode'}
      </Button>
    </section>
  );
}
