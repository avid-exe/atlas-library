import type { Metadata } from 'next';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { NotifyPanel } from '@/components/atlas/NotifyPanel';
import { ThemeSettings } from '@/components/atlas/ThemeSettings';

export const metadata: Metadata = { title: 'Settings — Atlas Library', description: 'Choose your theme and manage notifications on this device.' };

export default function SettingsPage() {
  return (
    <PageShell narrow>
      <PageIntro title="Settings" intro="Make Atlas Library yours. Choose your theme and the alerts you receive." />
      <ThemeSettings />
      <NotifyPanel />
    </PageShell>
  );
}
