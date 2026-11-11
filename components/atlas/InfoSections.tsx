import type { ReactNode } from 'react';

export function InfoSections({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border rounded-xl border border-border bg-card px-5 sm:px-7">{children}</div>;
}

export function InfoSection({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return <section id={id} className="py-5 sm:py-6">
    <h2 className="text-sm font-semibold text-foreground">{title}</h2>
    <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground [&_a]:text-link [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:no-underline">{children}</div>
  </section>;
}
