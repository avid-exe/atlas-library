import type { Metadata } from 'next';
import Link from 'next/link';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-static';
export const metadata: Metadata = { title: 'Offline — Atlas Library', robots: { index: false, follow: false } };

export default function OfflinePage() {
  return (
    <PageShell narrow>
      <PageIntro title="You are offline" intro="This page has not been saved on your device yet, so it cannot open without a connection." />
      <div className="rounded-xl border border-border bg-card p-6 text-sm">
        <p className="text-muted-foreground">Pages you have opened before still work offline, but they may be out of date. Reconnect to see the latest information, and always confirm on the official source before you act.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild><Link href="/guides">Open guides</Link></Button>
          <Button asChild variant="secondary"><Link href="/updates">Open updates</Link></Button>
        </div>
      </div>
    </PageShell>
  );
}
