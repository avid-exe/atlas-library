import type { Metadata } from 'next';
import Link from 'next/link';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { InfoSection, InfoSections } from '@/components/atlas/InfoSections';

export const metadata: Metadata = { title: 'Terms of Use — Atlas Library', description: 'Simple guidelines for using Atlas Library.' };

export default function TermsPage() {
  return <PageShell narrow>
    <PageIntro title="Terms of Use" intro="A few things to know when using Atlas Library." />
    <InfoSections>
      <InfoSection title="An independent student resource">
        <p>Atlas Library explains UNILESA processes in plain language. It is not an official university office or portal.</p>
      </InfoSection>
      <InfoSection title="Check the official source">
        <p>Requirements, fees and deadlines can change. Confirm details through the official source linked in each guide before acting. Comments and replies are community guidance, not university instructions.</p>
      </InfoSection>
      <InfoSection title="Keep discussions useful">
        <p>Share helpful tips and respectful replies. Do not post spam, links, personal details, harassment, accusations or misleading information. Comments may be held for review, hidden or removed.</p>
      </InfoSection>
      <InfoSection title="Payments and passwords">
        <p>Atlas Library does not collect university fees or ask for your student portal password. Use official university payment and sign-in channels.</p>
      </InfoSection>
      <InfoSection title="Something wrong?">
        <p>Use “Report issue” on a guide, or send <Link href="/feedback">feedback</Link>. Read our <Link href="/privacy">Privacy Policy</Link> for how submissions are handled.</p>
      </InfoSection>
    </InfoSections>
  </PageShell>;
}
