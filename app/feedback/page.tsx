import type { Metadata } from 'next';
import { FeedbackForm } from '@/components/atlas/FeedbackForm';
import { PageIntro, PageShell } from '@/components/atlas/Layout';

export const metadata: Metadata = { title: 'Feedback — Atlas Library', description: 'Tell the editors about wrong, outdated or missing information, or something hard to use.' };

export default function FeedbackPage() {
  return (
    <PageShell narrow>
      <PageIntro title="Feedback" intro="Tell the editors what is wrong, out of date or missing, or what was hard to use. To flag a single guide, use Report issue on that guide." />
      <FeedbackForm />
    </PageShell>
  );
}
