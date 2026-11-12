import type { Metadata } from 'next';
import Link from 'next/link';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { InfoSection, InfoSections } from '@/components/atlas/InfoSections';

export const metadata: Metadata = { title: 'Privacy Policy — Atlas Library', description: 'What Atlas Library stores and the choices you have.' };

export default function PrivacyPage() {
  return <PageShell narrow>
    <PageIntro title="Privacy Policy" intro="Browse without an account. Here is what we store when you use the site." />
    <InfoSections>
      <InfoSection title="Comments, replies and feedback">
        <p>We store the messages you submit. Approved comments and replies appear publicly without a student name. Reports and feedback are not published.</p>
        <p>Comments are screened automatically before they appear. The text you submit is sent to a third-party screening service for that check, and nothing else about you is sent with it. Do not include passwords, contact details or other private information.</p>
      </InfoSection>
      <InfoSection title="Keeping spam out">
        <p>We store a salted hash of your IP address with submissions and notification subscriptions to limit abuse. We also record searches that find no guide so we can improve the library.</p>
      </InfoSection>
      <InfoSection title="On your device">
        <p>Your browser remembers your theme, notification preferences and prompt choices. Public pages and assets may be saved for offline reading. Clear the site’s browser data to remove these.</p>
      </InfoSection>
      <InfoSection title="Optional notifications" id="notifications">
        <p>If you enable notifications, we store your device’s push address, delivery keys and chosen topics. Turn them off on the <Link href="/notifications">Notifications page</Link> to delete the subscription.</p>
      </InfoSection>
      <InfoSection title="Questions or removal requests">
        <p>Use <Link href="/feedback">Feedback</Link> to raise a privacy concern or request removal of a comment. Include the guide and the comment text so we can find it.</p>
      </InfoSection>
    </InfoSections>
  </PageShell>;
}
