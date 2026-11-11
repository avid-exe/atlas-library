'use client';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

export function clearDraft(key: string) { try { localStorage.removeItem(key); } catch {} }
export function DraftTools({ storageKey, value, restore }: { storageKey: string; value: Record<string, any>; restore: (v: any) => void }) {
  const [saved, setSaved] = useState<any>(null);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState(false);
  const [mobile, setMobile] = useState(false);
  useEffect(() => { try { const raw = localStorage.getItem(storageKey); if (raw) setSaved(JSON.parse(raw)); } catch {} setReady(true); }, [storageKey]);
  useEffect(() => {
    if (!ready || saved) return;
    const timer = setTimeout(() => { try { localStorage.setItem(storageKey, JSON.stringify(value)); setNote('Draft saved on this device.'); } catch { setNote('Device draft storage unavailable. Save your work before leaving.'); } }, 700);
    return () => clearTimeout(timer);
  }, [value, ready, saved, storageKey]);
  return <div className="space-y-3 rounded-xl border border-border p-3">
    {saved && <div className="flex flex-wrap items-center gap-2 text-sm"><span>A saved draft is available.</span><Button type="button" size="sm" onClick={() => { restore(saved); setSaved(null); }}>Restore draft</Button><Button type="button" size="sm" variant="ghost" onClick={() => { clearDraft(storageKey); setSaved(null); }}>Discard saved draft</Button></div>}
    <div className="flex flex-wrap items-center justify-between gap-2"><p role="status" className="text-xs text-muted-foreground">{note}</p><Button type="button" size="sm" variant="secondary" onClick={() => setPreview(!preview)}>{preview ? 'Close preview' : 'Preview'}</Button></div>
    {preview && <div><Button type="button" size="sm" variant="ghost" onClick={() => setMobile(!mobile)}>{mobile ? 'Full-width preview' : 'Phone-width preview'}</Button><article className={`mx-auto mt-2 space-y-4 rounded-xl border border-border bg-card p-4 ${mobile ? 'max-w-[360px]' : ''}`}><p className="text-xs text-muted-foreground">Unsaved preview</p><h2 className="text-xl font-semibold">{value.title || 'Untitled'}</h2><p className="whitespace-pre-wrap text-sm">{value.summary || value.body}</p>{value.key_facts && <section><h3 className="font-medium">At a glance</h3><p className="whitespace-pre-wrap text-sm">{value.key_facts}</p></section>}{value.steps && <section><h3 className="font-medium">Steps</h3><ol className="list-decimal space-y-2 pl-5 text-sm">{String(value.steps).split('\n').filter(Boolean).map((s, i) => <li key={i}>{s}</li>)}</ol></section>}{value.mistakes && <p className="whitespace-pre-wrap text-sm">{value.mistakes}</p>}</article></div>}
  </div>;
}
