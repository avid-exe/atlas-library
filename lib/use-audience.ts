'use client';
import { useMemo, useSyncExternalStore } from 'react';
import type { Choice } from './audience';

// The student's faculty and department live only in this browser (localStorage). No account, and nothing is sent to
// the server unless they also turn on notifications. The department key is the one used before faculties existed.
const FACULTY_KEY = 'atlas-faculty';
const DEPT_KEY = 'atlas-department';
const EVENT = 'atlas-audience-change';

function subscribe(cb: () => void) {
  window.addEventListener('storage', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(EVENT, cb);
  };
}

// One string snapshot, so React sees a stable value until something actually changes.
const read = () => {
  return '|'; // Faculty and department personalization has been retired.
};
const parse = (s: string): Choice => { const [faculty = '', department = ''] = s.split('|'); return { faculty, department }; };

// Server render and first client render both see "nothing chosen", so there is no hydration mismatch.
export function useChoice(): Choice {
  const snap = useSyncExternalStore(subscribe, read, () => '|');
  return useMemo(() => parse(snap), [snap]);
}

export const getChoice = (): Choice => parse(read());

export function setChoice(c: Choice) {
  try {
    if (c.faculty) localStorage.setItem(FACULTY_KEY, c.faculty); else localStorage.removeItem(FACULTY_KEY);
    if (c.department) localStorage.setItem(DEPT_KEY, c.department); else localStorage.removeItem(DEPT_KEY);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
