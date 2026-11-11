'use client';
import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { fmt, statusOf, type St } from '@/lib/status';
import { Chip } from './Chip';
import { StatusBadge } from './StatusBadge';

export type SourceRow = { key: string; title: string; owner: string; url: string; category: string; status: St; lastVerified: string | null; validUntil: string | null; statusOverride: St | null };
const filters: { value: St | null; label: string }[] = [
  { value: null, label: 'All statuses' }, { value: 'verified', label: 'Verified' }, { value: 'review', label: 'Needs review' }, { value: 'expired', label: 'Expired' }, { value: 'closed', label: 'Closed' },
];

export function SourcesTable({ all }: { all: SourceRow[] }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<St | null>(null);
  // Offline copies can be old, so after load the status is re-checked against today's date.
  const [live, setLive] = useState(false);
  useEffect(() => setLive(true), []);
  const stOf = (r: SourceRow): St => (live ? statusOf(r.lastVerified, r.validUntil, r.statusOverride) : r.status);
  const term = q.trim().toLowerCase();
  const rows = all.filter((r) => (!f || stOf(r) === f) && (!term || `${r.title} ${r.owner} ${r.category}`.toLowerCase().includes(term)));
  return (
    <>
      <label htmlFor="src-search" className="sr-only">Search sources</label>
      <Input id="src-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sources" className="h-9 max-w-sm bg-card" />
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {filters.map((x) => <Chip key={x.label} active={f === x.value} onClick={() => setF(x.value)}>{x.label}</Chip>)}
      </div>
      <ul className="mt-5 space-y-3 md:hidden">
        {rows.map((r) => <li key={r.key} className="rounded-xl border border-border bg-card p-4">
          <div className="mb-2"><StatusBadge status={stOf(r)} /></div>
          <h2 className="break-words text-sm font-medium">{r.url.includes('REPLACE-ME') ? r.title : <a href={r.url} target="_blank" rel="noreferrer" className="text-link underline underline-offset-4">{r.title}<ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" /></a>}</h2>
          <dl className="mt-3 space-y-1 text-sm text-muted-foreground"><div><dt className="inline font-medium">Category: </dt><dd className="inline">{r.category}</dd></div><div><dt className="inline font-medium">Owner: </dt><dd className="inline">{r.owner}</dd></div><div><dt className="inline font-medium">Last source check: </dt><dd className="inline">{r.lastVerified ? fmt(r.lastVerified) : 'Not recorded'}</dd></div></dl>
        </li>)}
        {!rows.length && <li className="py-6 text-sm text-muted-foreground">No sources match.</li>}
      </ul>
      <div className="mt-6 hidden overflow-x-auto rounded-xl border border-border bg-card md:block">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border bg-muted text-muted-foreground">
            <tr>{['Title', 'Category', 'Owner', 'Status', 'Last source check'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-border transition-colors last:border-0 hover:bg-muted/60">
                <td className="px-4 py-3">
                  {r.url.includes('REPLACE-ME') ? <span className="font-medium">{r.title}</span> : (
                    <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-link underline underline-offset-4 hover:no-underline">{r.title} <ExternalLink className="size-3.5" /></a>
                  )}
                </td>
                <td className="px-4 py-3">{r.category}</td><td className="px-4 py-3">{r.owner}</td>
                <td className="px-4 py-3"><StatusBadge status={stOf(r)} /></td>
                <td className="px-4 py-3 text-muted-foreground">{fmt(r.lastVerified)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No sources match.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
