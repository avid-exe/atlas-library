'use client';
// Shared Turnstile token store. One solve lasts the whole app session: the token is kept in
// sessionStorage (so it survives navigation and reloads) and only expires after two hours without
// a protected action. Clearing it is the only way the widget comes back.
import { useSyncExternalStore } from 'react';

const KEY = 'atlas-turnstile-token';
const EXP_KEY = 'atlas-turnstile-expiry';
const EVENT = 'atlas-turnstile-token-change';
const IDLE_MS = 2 * 60 * 60 * 1000;
let expiryTimer: number | undefined;

function clear(): void {
  try {
    window.sessionStorage.removeItem(KEY);
    window.sessionStorage.removeItem(EXP_KEY);
  } catch {}
}

function read(): string {
  if (typeof window === 'undefined') return '';
  let token = '';
  let exp = 0;
  try {
    token = window.sessionStorage.getItem(KEY) ?? '';
    exp = Number(window.sessionStorage.getItem(EXP_KEY) ?? 0);
  } catch { return ''; }
  if (!token) return '';
  if (!Number.isFinite(exp) || exp <= Date.now()) {
    clear();
    return '';
  }
  return token;
}

function scheduleExpiry(): void {
  if (typeof window === 'undefined') return;
  if (expiryTimer) window.clearTimeout(expiryTimer);
  let exp = 0;
  try { exp = Number(window.sessionStorage.getItem(EXP_KEY) ?? 0); } catch {}
  if (!Number.isFinite(exp) || exp <= Date.now()) return;
  const delay = Math.min(Math.max(exp - Date.now() + 1000, 1000), 2_147_483_647);
  expiryTimer = window.setTimeout(() => {
    expiryTimer = undefined;
    window.dispatchEvent(new Event(EVENT));
  }, delay);
}

// Each protected request resets the inactivity window, matching the server's sliding pass cookie.
export function touchTurnstile(): void {
  if (typeof window === 'undefined') return;
  try {
    if (!window.sessionStorage.getItem(KEY)) return;
    window.sessionStorage.setItem(EXP_KEY, String(Date.now() + IDLE_MS));
  } catch {}
  scheduleExpiry();
}

export function getTurnstileToken(): string {
  const token = read();
  if (token) touchTurnstile();
  return token;
}

export function setTurnstileToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.sessionStorage.setItem(KEY, token);
      window.sessionStorage.setItem(EXP_KEY, String(Date.now() + IDLE_MS));
    } else clear();
  } catch {}
  scheduleExpiry();
  window.dispatchEvent(new Event(EVENT));
}

export function clearTurnstileToken(): void {
  setTurnstileToken('');
}

function subscribe(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  scheduleExpiry();
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

export function useTurnstileToken(): string {
  return useSyncExternalStore(subscribe, read, () => '');
}
