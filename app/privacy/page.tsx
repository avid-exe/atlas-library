import type { Metadata } from 'next';
import Link from 'next/link';
import { PageIntro, PageShell } from '@/components/atlas/Layout';

export const metadata: Metadata = {
  title: 'Privacy Policy — Atlas Library',
  description: 'How Atlas Library protects student privacy and handles anonymous comments.',
};

export default function PrivacyPage() {
  return (
    <PageShell narrow>
      <PageIntro
        title="Privacy Policy"
        intro="Atlas Library is designed from the ground up to respect student privacy. We do not require registration, we do not track individuals, and we do not collect personal records."
      />

      <div className="space-y-6 text-sm text-foreground">
        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">1. Information We Do Not Collect</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            Atlas Library does not require an account, username, student matriculation number, or email address to browse guides or post student tips. We never ask for or store passwords.
          </p>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">2. Anonymous Comments &amp; AI Screening</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            When you post a tip under a guide, it is completely anonymous. Before appearing, comments are checked by automated artificial intelligence (Google Gemini) solely to screen out phone numbers, email addresses, abusive language, and scam links.
          </p>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            Comments containing personal contact details or accusations are automatically rejected to protect the safety of all students.
          </p>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">3. Anti-Spam Rate Limiting</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            To prevent spam bots from flooding the comment and report systems, incoming requests generate a cryptographically scrambled (SHA-256 hashed with secret salt) representation of your network IP address. The raw IP address is never stored in our database.
          </p>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">4. Local Storage, Saved Pages &amp; Cookies</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            We use your browser&apos;s local storage to remember your light/dark theme preference (<code className="rounded bg-muted px-1.5 py-0.5">atlas-theme</code>) and, if you choose one, your department (<code className="rounded bg-muted px-1.5 py-0.5">atlas-department</code>). Your department choice stays on your device. It is only shared with us if you also turn on notifications (see section 5). Clear it at any time with the Clear button next to the department selector.
          </p>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            To let you read guides offline, the app saves copies of the public pages you open on your device. The admin area and anything you type are never saved. Session cookies are only used for authorized editorial administrators accessing the <code className="rounded bg-muted px-1.5 py-0.5">/admin</code> dashboard.
          </p>
        </section>

        <section id="notifications" className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">5. Notifications</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            Notifications are off unless you turn them on. If you do, your browser gives us a private push address for your device. We store that address, and your department if you chose one, so we can send urgent notices. We do not collect your name, email address or phone number. A scrambled (hashed) form of your IP address is kept with the subscription only to limit abuse.
          </p>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            To unsubscribe, turn the switch off on the <Link href="/updates#notifications" className="text-link underline underline-offset-4 hover:no-underline">Updates page</Link>. This deletes your subscription from our database. You can also block notifications in your browser&apos;s site settings, and we remove addresses that your browser reports as no longer valid.
          </p>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">6. Questions &amp; Data Rights</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            If you have any questions regarding privacy or wish to request the removal of a comment you posted, reach out to the editorial team via our contact page.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
