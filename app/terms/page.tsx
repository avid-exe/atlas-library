import type { Metadata } from 'next';
import { PageIntro, PageShell } from '@/components/atlas/Layout';

export const metadata: Metadata = {
  title: 'Terms of Use — Atlas Library',
  description: 'Terms of use and disclaimer for Atlas Library UNILESA student information resource.',
};

export default function TermsPage() {
  return (
    <PageShell narrow>
      <PageIntro
        title="Terms of Use"
        intro="Atlas Library is an independent, plain-language student knowledge base. Please read these terms before using the guides."
      />

      <div className="space-y-6 text-sm text-foreground">
        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">1. Independent Student Resource</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            Atlas Library is a community initiative designed to help University of Ilesa (UNILESA) students navigate campus processes. It is not an official university administrative office, financial cashier, or portal authority.
          </p>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">2. Precedence of Official University Sources</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            Every guide in Atlas Library links to an official university webpage, circular, or portal. While we make every effort to verify information regularly, university regulations, deadlines, and fee schedules may change without notice. <strong>Always rely on the linked official source before taking time-sensitive or financial actions.</strong>
          </p>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">3. Student Comments Guidelines</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            When posting anonymous tips or comments, you agree to refrain from:
          </p>
          <ul className="mt-2 list-disc pl-5 space-y-1 text-muted-foreground">
            <li>Posting links, advertisements, or promotional services.</li>
            <li>Sharing personal telephone numbers, bank account details, or social media handles.</li>
            <li>Harassing, accusing, or naming individual lecturers, students, or staff members.</li>
            <li>Posting misleading information regarding school fees or registration procedures.</li>
          </ul>
        </section>

        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold">4. Payments &amp; Fraud Prevention</h2>
          <p className="mt-2 text-muted-foreground leading-relaxed">
            Atlas Library never accepts payments, tuition fees, or hostel dues. All payments must be processed directly through official UNILESA portals and authorized banking channels. Never transfer funds to individuals claiming to represent university administration or Atlas Library.
          </p>
        </section>
      </div>
    </PageShell>
  );
}
