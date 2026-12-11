import type { Metadata } from 'next';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { UpdatesList } from '@/components/atlas/ContentCards';
import { getGuides, getUpdates } from '@/lib/db';
import { withRecommended } from '@/lib/recommend';
import { statusOf } from '@/lib/status';

export const revalidate = 300;
export const metadata: Metadata = { title: 'Updates — Atlas Library', description: 'Recent notices for UNILESA students, linked to official sources.' };

export default async function UpdatesPage() {
  const [rawUpdates, guides] = await Promise.all([getUpdates(), getGuides()]);
  const updates = withRecommended(rawUpdates, guides, statusOf);
  return (
    <PageShell narrow>
      <PageIntro title="Updates" intro="Short notices for students. Open the official source for full details." />
      <UpdatesList updates={updates} />
    </PageShell>
  );
}
