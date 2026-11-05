'use client';
import type { ReactNode } from 'react';

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm transition-[background-color,border-color,transform] duration-200 active:scale-95 ${
        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-ring hover:bg-muted'}`}>
      {children}
    </button>
  );
}
