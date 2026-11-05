import type { Metadata } from 'next';
import { Mail, Phone, ShieldAlert, BookOpen } from 'lucide-react';
import { PageIntro, PageShell } from '@/components/atlas/Layout';

export const metadata: Metadata = {
  title: 'Contact Us — Atlas Library',
  description: 'Reach the Atlas Library editorial team or find official UNILESA student support contacts.',
};

export default function ContactPage() {
  return (
    <PageShell narrow>
      <PageIntro
        title="Contact & Support"
        intro="Have feedback on a guide, spotted outdated information, or looking for an official university office?"
      />

      <div className="space-y-6">
        <section className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-3">
            <BookOpen className="size-5 text-primary" />
            <h2 className="text-lg font-semibold">Atlas Library Editorial Team</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Atlas Library is maintained by student volunteers and developers to provide clear, verified step-by-step guidance.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            <li>
              <strong>Report outdated info:</strong> Click the &ldquo;Report issue&rdquo; button directly at the bottom of any guide.
            </li>
            <li>
              <strong>Suggest a new guide:</strong> Email us at{' '}
              <a href="mailto:support@atlaslibrary.org" className="text-link underline underline-offset-4">
                support@atlaslibrary.org
              </a>{' '}
              with the title and official university link.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-3">
            <Phone className="size-5 text-primary" />
            <h2 className="text-lg font-semibold">Official UNILESA Channels</h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            For personal portal issues, matriculation numbers, payment confirmations, and admission clearance, always consult official University of Ilesa offices:
          </p>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-2 border-b border-border/50">
              <span className="font-medium">Student Affairs Division</span>
              <span className="text-muted-foreground">Main Campus, Student Affairs Building</span>
            </li>
            <li className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-2 border-b border-border/50">
              <span className="font-medium">ICT / Portal Support Desk</span>
              <span className="text-muted-foreground">ICT Centre / services portal support line</span>
            </li>
            <li className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-2">
              <span className="font-medium">University Bursary (Payments)</span>
              <span className="text-muted-foreground">Administrative Block</span>
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-review-border bg-review-bg p-5 text-review-text">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-5 shrink-0" />
            <h3 className="font-semibold text-sm">Security Notice</h3>
          </div>
          <p className="mt-2 text-xs leading-relaxed">
            Atlas Library staff will <strong>never</strong> ask you for your portal password, PIN, or request payment into any personal bank account. All official university payments must be completed through official university portals and Remita.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
