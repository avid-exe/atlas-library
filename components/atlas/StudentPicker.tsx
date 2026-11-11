'use client';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { Department, Faculty } from '@/lib/db';
import { NO_CHOICE } from '@/lib/audience';
import { setChoice, useChoice } from '@/lib/use-audience';

const select = 'h-10 min-w-0 max-w-full rounded-md border border-input bg-card px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm';

// "My faculty and department": two linked selects. The choice is saved on this device only.
export function StudentPicker({ faculties, departments, className = '' }: { faculties: Faculty[]; departments: Department[]; className?: string }) {
  const choice = useChoice();
  const dept = departments.find((d) => d.id === choice.department);
  const faculty = faculties.find((f) => f.id === choice.faculty);

  // Keep the saved choice valid. A department or faculty that no longer exists would hide content for no visible
  // reason, and a department always decides its faculty (this also upgrades choices saved before faculties existed).
  useEffect(() => {
    if (!faculties.length) return;
    if (choice.department && !dept) return setChoice({ faculty: faculty ? choice.faculty : '', department: '' });
    if (dept && choice.faculty !== dept.faculty_id) return setChoice({ faculty: dept.faculty_id, department: dept.id });
    if (choice.faculty && !faculty) setChoice(NO_CHOICE);
  }, [choice, dept, faculty, faculties.length]);

  if (!faculties.length) return null;
  const inFaculty = departments.filter((d) => d.faculty_id === choice.faculty);

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="flex flex-wrap items-center gap-2">
          <Label htmlFor="my-faculty">My faculty</Label>
          <select id="my-faculty" value={faculty ? faculty.id : ''} onChange={(e) => setChoice({ faculty: e.target.value, department: '' })} className={select}>
            <option value="">All faculties</option>
            {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <Label htmlFor="my-department">My department</Label>
          <select
            id="my-department" value={dept && dept.faculty_id === choice.faculty ? dept.id : ''} disabled={!faculty || !inFaculty.length}
            onChange={(e) => setChoice({ faculty: choice.faculty, department: e.target.value })} aria-describedby="my-audience-hint" className={select}
          >
            <option value="">{faculty ? 'All departments' : 'Choose a faculty first'}</option>
            {inFaculty.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </span>
        {(faculty || dept) && <Button type="button" variant="ghost" size="sm" onClick={() => setChoice(NO_CHOICE)}>Clear</Button>}
      </div>
      <p id="my-audience-hint" className="mt-1.5 text-xs text-muted-foreground">
        Optional. Saved on this device only. We show items for everyone plus your faculty and department first.
      </p>
    </div>
  );
}
