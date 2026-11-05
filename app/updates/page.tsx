import type { Metadata } from 'next';
import { ExternalLink } from 'lucide-react';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { getUpdates } from '@/lib/db';
import { fmt } from '@/lib/status';

export const revalidate = 300;
export const metadata: Metadata = { title: 'Updates — Atlas Library', description: 'Recent notices for UNILESA students, linked to official sources.' };

export default async function UpdatesPage() {
  const updates = await getUpdates();
  return (
    <PageShell narrow>
      <PageIntro title="Updates" intro="Short notices for students. Open the official source for full details." />
      {updates.length ? (
        <ul className="space-y-3">
          {updates.map((u) => (
            <li key={u.id} className="hover-lift rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">{fmt(u.created_at.slice(0, 10))}</p>
              <h2 className="mt-1 font-semibold">{u.title}</h2>
              <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">{u.body}</p>
              {u.source_url && (
                <a href={u.source_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-link underline underline-offset-4 hover:no-underline">Open official source <ExternalLink className="size-3.5" /></a>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="text-muted-foreground">No updates yet.</p>}
    </PageShell>
  );
}
