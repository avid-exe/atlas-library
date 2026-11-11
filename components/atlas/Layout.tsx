import Link from 'next/link';
import type { ReactNode } from 'react';
import { SiteHeader } from './Header';
import { LogoMark } from './LogoMark';
import { ContentRefresh } from './ContentRefresh';

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-card not-print">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 text-sm sm:px-6 sm:py-8 text-muted-foreground md:flex-row md:items-center md:justify-between md:gap-8">
        <div className="flex max-w-md items-start gap-3">
          <LogoMark className="mt-0.5 size-6 shrink-0" />
          <p className="min-w-0 leading-relaxed">Use the linked official source for current requirements and time-sensitive updates.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-4 gap-y-1 sm:gap-x-5 md:shrink-0">
          <Link href="/terms" className="inline-flex min-h-11 items-center whitespace-nowrap hover:text-foreground">Terms of Use</Link>
          <Link href="/privacy" className="inline-flex min-h-11 items-center whitespace-nowrap hover:text-foreground">Privacy Policy</Link>
          <Link href="/contact" className="inline-flex min-h-11 items-center whitespace-nowrap hover:text-foreground">Contact Us</Link>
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
      <ContentRefresh />
      <main id="main-content" tabIndex={-1} className={`mx-auto w-full flex-1 px-4 pt-8 sm:px-6 sm:pt-12 focus:outline-none ${narrow ? 'max-w-[760px]' : 'max-w-6xl'}`}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function PageIntro({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="mb-8 border-b border-border pb-6">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{intro}</p>
    </div>
  );
}
