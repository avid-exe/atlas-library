import type { Metadata } from 'next';
import { PageShell } from '@/components/atlas/Layout';
import AdminApp from '@/components/AdminApp';

export const metadata: Metadata = { title: 'Admin — Atlas Library', robots: { index: false, follow: false } };

export default function Admin() {
  return <PageShell><AdminApp /></PageShell>;
}
