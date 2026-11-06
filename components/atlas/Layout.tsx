import Link from 'next/link';
import type { ReactNode } from 'react';
import { SiteHeader } from './Header';
import { LogoMark } from './LogoMark';

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border not-print">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <LogoMark className="size-6" />
          <p>Use the linked official source for current requirements and time-sensitive updates.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-2">
          <Link href="/terms" className="hover:text-foreground">Terms of Use</Link>
          <span aria-hidden="true">|</span>
          <Link href="/privacy" className="hover:text-foreground">Privacy Policy</Link>
          <span aria-hidden="true">|</span>
          <Link href="/contact" className="hover:text-foreground">Contact Us</Link>
          <span aria-hidden="true">|</span>
          <Link href="/install" className="hover:text-foreground">Install app</Link>
        </nav>
      </div>
    </footer>
  );
}

export function PageShell({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:border focus:border-border focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md"
      >
        Skip to main content
      </a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className={`mx-auto w-full flex-1 px-4 pt-10 focus:outline-none ${narrow ? 'max-w-[760px]' : 'max-w-6xl'}`}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function PageIntro({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="mb-8">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">{intro}</p>
    </div>
  );
}
