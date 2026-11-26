import './globals.css';
import type { Metadata, Viewport } from 'next';
import { OfflineBanner } from '@/components/atlas/OfflineBanner';
import { PushPrompt } from '@/components/atlas/PushPrompt';
import { PwaRegister } from '@/components/atlas/PwaRegister';
import { CommunityPrompt } from '@/components/atlas/CommunityPrompt';

export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  title: 'Atlas Library — verified UNILESA student information',
  applicationName: 'Atlas Library',
  description: 'Find what you need at UNILESA, with the official source behind it.',
  appleWebApp: { capable: true, title: 'Atlas Library', statusBarStyle: 'default' },
};
// Browser bar colours match the --background token in light and dark mode.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7faff' },
    { media: '(prefers-color-scheme: dark)', color: '#111111' },
  ],
};

const themeScript = `try{var t=localStorage.getItem('atlas-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        {children}
        <OfflineBanner />
        <PushPrompt />
        <CommunityPrompt />
        <PwaRegister />
      </body>
    </html>
  );
}
