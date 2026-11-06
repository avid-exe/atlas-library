'use client';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { Department } from '@/lib/db';
import { setDepartment, useDepartment } from '@/lib/use-department';

export function DepartmentPicker({ departments, className = '' }: { departments: Department[]; className?: string }) {
  const dept = useDepartment();

  // A saved department that no longer exists would hide content for no visible reason, so drop it.
  useEffect(() => {
    if (dept && departments.length && !departments.some((d) => d.id === dept)) setDepartment('');
  }, [dept, departments]);

  if (!departments.length) return null;
  const faculties = Array.from(new Set(departments.map((d) => d.faculty)));

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="my-department">My department</Label>
        <select
          id="my-department"
          value={departments.some((d) => d.id === dept) ? dept : ''}
          onChange={(e) => setDepartment(e.target.value)}
          className="h-10 min-w-0 max-w-full rounded-md border border-input bg-card px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
        >
          <option value="">All departments</option>
          {faculties.map((f) => {
            const list = departments.filter((d) => d.faculty === f);
            const opts = list.map((d) => <option key={d.id} value={d.id}>{d.name}</option>);
            return f ? <optgroup key={f} label={f}>{opts}</optgroup> : opts;
          })}
        </select>
        {dept && <Button type="button" variant="ghost" size="sm" onClick={() => setDepartment('')}>Clear</Button>}
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">Optional. Saved on this device only. We show items for everyone plus your department.</p>
    </div>
  );
}
