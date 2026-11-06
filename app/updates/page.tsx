import type { Metadata } from 'next';
import { PageIntro, PageShell } from '@/components/atlas/Layout';
import { DepartmentPicker } from '@/components/atlas/DepartmentPicker';
import { UpdatesList } from '@/components/atlas/DeptContent';
import { NotifyToggle } from '@/components/atlas/NotifyToggle';
import { getDepartments, getUpdates } from '@/lib/db';

export const revalidate = 300;
export const metadata: Metadata = { title: 'Updates — Atlas Library', description: 'Recent notices for UNILESA students, linked to official sources.' };

export default async function UpdatesPage() {
  const [updates, departments] = await Promise.all([getUpdates(), getDepartments()]);
  return (
    <PageShell narrow>
      <PageIntro title="Updates" intro="Short notices for students. Open the official source for full details." />
      <DepartmentPicker departments={departments} className="mb-6" />
      <NotifyToggle />
      <UpdatesList updates={updates} />
    </PageShell>
  );
}
