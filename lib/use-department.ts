'use client';
import { useSyncExternalStore } from 'react';

// The student's department lives only in this browser (localStorage). No account, nothing sent to the server
// unless they also turn on notifications.
const KEY = 'atlas-department';
const EVENT = 'atlas-department-change';

function subscribe(cb: () => void) {
  window.addEventListener('storage', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener(EVENT, cb);
  };
}
const read = () => {
  try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; }
};

// Server render and first client render both see "no department", so there is no hydration mismatch.
export const useDepartment = () => useSyncExternalStore(subscribe, read, () => '');

export function setDepartment(id: string) {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
