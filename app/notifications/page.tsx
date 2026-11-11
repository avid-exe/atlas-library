import type { Metadata } from 'next';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { NotifyPanel } from '@/components/atlas/NotifyPanel';

export const metadata: Metadata = { title: 'Notifications — Atlas Library', description: 'Choose which alerts Atlas Library sends to this device.' };

export default function NotificationsPage() {
  return (
    <PageShell narrow>
      <PageIntro title="Notifications" intro="Ask for a short alert when something urgent is posted. You choose what you hear about, and you can turn it off at any time." />
      <NotifyPanel />
    </PageShell>
  );
}
