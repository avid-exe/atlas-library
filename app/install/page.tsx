import type { Metadata } from 'next';
import Link from 'next/link';
import { PageIntro, PageShell } from '@/components/atlas/Layout';

export const metadata: Metadata = { title: 'Install the app — Atlas Library', description: 'Add Atlas Library to your phone or computer and read saved guides offline.' };

const card = 'rounded-xl border border-border bg-card p-6';

export default function InstallPage() {
  return (
    <PageShell narrow>
      <PageIntro title="Install the app" intro="Add Atlas Library to your home screen. It opens like an app, and guides you have already opened still work without data." />
      <div className="space-y-6 text-sm">
        <section className={card}>
          <h2 className="text-base font-semibold">iPhone and iPad</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Open this site in Safari.</li>
            <li>Tap the Share button.</li>
            <li>Tap Add to Home Screen, then Add.</li>
          </ol>
          <p className="mt-2 text-muted-foreground">Notifications on iPhone need iOS 16.4 or later, and only work after you open Atlas from the home screen icon.</p>
        </section>
        <section className={card}>
          <h2 className="text-base font-semibold">Android and computers</h2>
          <p className="mt-2 text-muted-foreground">Chrome and Edge show an Install app button at the top of the page when installing is possible. You can also use the browser menu and choose Install app.</p>
        </section>
        <section className={card}>
          <h2 className="text-base font-semibold">Reading offline</h2>
          <p className="mt-2 text-muted-foreground">Pages you open are saved on your device. When you are offline you will see a notice, and saved pages may be out of date. Verified labels are re-checked against today&apos;s date. The admin area and anything you type are never saved.</p>
        </section>
        <section className={card}>
          <h2 className="text-base font-semibold">Urgent notices</h2>
          <p className="mt-2 text-muted-foreground">You can ask for a short alert when an urgent notice is posted. <Link href="/updates#notifications" className="text-link underline underline-offset-4 hover:no-underline">Go to notification settings</Link>.</p>
        </section>
      </div>
    </PageShell>
  );
}
