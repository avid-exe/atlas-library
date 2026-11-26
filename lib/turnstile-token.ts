'use client';
// Shared Turnstile token store. The token lives in sessionStorage so it survives client-side navigation,
// and a custom event keeps every mounted widget and form in sync within the same tab.
import { useSyncExternalStore } from 'react';

const KEY = 'atlas-turnstile-token';
const EVENT = 'atlas-turnstile-token-change';

function read(): string {
  if (typeof window === 'undefined') return '';
  try { return window.sessionStorage.getItem(KEY) ?? ''; } catch { return ''; }
}

export function getTurnstileToken(): string {
  return read();
}

export function setTurnstileToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) window.sessionStorage.setItem(KEY, token);
    else window.sessionStorage.removeItem(KEY);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function clearTurnstileToken(): void {
  setTurnstileToken('');
}

function subscribe(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

export function useTurnstileToken(): string {
  return useSyncExternalStore(subscribe, read, () => '');
}
