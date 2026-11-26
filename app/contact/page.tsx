import type { Metadata } from 'next';
import Link from 'next/link';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { InfoSection, InfoSections } from '@/components/atlas/InfoSections';
import { Button } from '@/components/ui/button';
import { WhatsAppIcon } from '@/components/atlas/WhatsAppIcon';
import { COMMUNITY_URL } from '@/lib/community';

export const metadata: Metadata = { title: 'Contact & Support — Atlas Library', description: 'Report a guide issue, share feedback or find official sources.' };

export default function ContactPage() {
  return <PageShell narrow>
    <PageIntro title="Contact & Support" intro="Choose the right place for your question." />
    <InfoSections>
      <InfoSection title="A correction or guide suggestion">
        <p>Use “Report issue” on the relevant guide, or send feedback about the library. Include the page and what needs changing; leave out private information.</p>
        <div className="pt-1"><Button asChild size="sm" variant="secondary"><Link href="/feedback" className="!no-underline">Send feedback</Link></Button></div>
      </InfoSection>
      <InfoSection title="A university or student account issue">
        <p>For admissions, payments or portal access, contact the university through its official channels. Atlas Library cannot access your student account.</p>
        <div className="pt-1"><Button asChild size="sm" variant="secondary"><Link href="/sources" className="!no-underline">Find official sources</Link></Button></div>
      </InfoSection>
      <InfoSection title="Join Our Community">
        <p>Talk with other UNILESA students and get quick updates from Atlas Library on WhatsApp. The channel is for community help, not official university support.</p>
        <div className="pt-1"><Button asChild size="sm" variant="secondary"><a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="!no-underline"><WhatsAppIcon className="size-4 text-muted-foreground" />Join Our Community</a></Button></div>
      </InfoSection>
    </InfoSections>
  </PageShell>;
}
