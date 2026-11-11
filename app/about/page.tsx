import type { Metadata } from 'next';
import Link from 'next/link';
import { UsersRound } from 'lucide-react';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { InfoSection, InfoSections } from '@/components/atlas/InfoSections';
import { StatusBadge } from '@/components/atlas/StatusBadge';
import { STALE_DAYS } from '@/lib/status';

export const metadata: Metadata = { title: 'About — Atlas Library', description: 'Clear student guides with links to official sources.' };

export default function AboutPage() {
  const labels = [
    { status: 'verified' as const, text: 'Marked as checked by an editor.' },
    { status: 'review' as const, text: 'Needs a check before you rely on it.' },
    { status: 'expired' as const, text: 'May be out of date. Confirm the current details.' },
    { status: 'closed' as const, text: 'The application or event window has ended.' },
  ];
  return <PageShell narrow>
    <PageIntro title="About Atlas Library" intro="Clear steps for student life at UNILESA, with official sources close at hand." />
    <section aria-labelledby="who-for" className="mb-8">
      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Who this is for</p>
      <h2 id="who-for" className="text-xl font-semibold leading-snug tracking-tight text-balance sm:text-2xl">Built for every UNILESA student</h2>
      <div className="mt-4 flex flex-col items-start gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:p-5">
        <UsersRound className="mt-0.5 size-5 shrink-0 text-foreground" aria-hidden="true" />
        <p className="min-w-0 text-sm leading-relaxed text-muted-foreground">From your first registration to your final clearance, Atlas Library helps you find your next step. It is an independent resource for every University of Ilesa student, not an official university service. Always confirm current requirements through the linked official source.</p>
      </div>
    </section>
    <InfoSections>
      <InfoSection title="Understand the labels">
        <p>The status tells you whether to rely on a guide; “Last source check” records when its source was checked. Automatic status expires after {STALE_DAYS} days, and editors can set a status when circumstances change.</p>
        <ul className="divide-y divide-border">{labels.map((item) => <li key={item.status} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4"><span className="shrink-0 sm:w-28"><StatusBadge status={item.status} /></span><span>{item.text}</span></li>)}</ul>
      </InfoSection>
      <InfoSection title="Help keep it useful">
        <p>Share a tip or reply beneath a guide. Comments are screened before appearing. Report outdated information with “Report issue”, or <Link href="/feedback">suggest an improvement</Link>.</p>
      </InfoSection>
    </InfoSections>
  </PageShell>;
}
