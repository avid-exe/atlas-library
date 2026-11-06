// Pure helpers for named admin logins. No Next.js imports, so they can be unit tested with plain Node.
import { createHash, createHmac, timingSafeEqual } from 'crypto';

export type AdminUser = { name: string; password: string };

export const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
export const USERNAME_RE = /^[a-z0-9_-]{2,32}$/;

// ADMIN_USERS="ada:longpassword1,tunde:longpassword2". The password is everything after the first colon,
// so it may contain colons but not commas. ADMIN_PASSWORD still works as a fallback user called "admin".
export function parseAdminUsers(usersEnv?: string, legacyPassword?: string): AdminUser[] {
  const out: AdminUser[] = [];
  const seen = new Set<string>();
  for (const part of (usersEnv ?? '').split(',')) {
    const entry = part.trim();
    const i = entry.indexOf(':');
    if (i < 1) continue;
    const name = entry.slice(0, i).trim().toLowerCase();
    const password = entry.slice(i + 1);
    if (!USERNAME_RE.test(name) || !password || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, password });
  }
  if (legacyPassword && !seen.has('admin')) out.push({ name: 'admin', password: legacyPassword });
  return out;
}

const digest = (s: string) => createHash('sha256').update(s).digest();

// Constant-time password check. Hashing first makes both buffers the same length.
export function passwordMatches(input: string, expected: string): boolean {
  return timingSafeEqual(digest(input), digest(expected));
}

// The signing key depends on the salt AND that user's password: changing a password, or removing the user,
// invalidates their sessions.
const sessionKey = (user: AdminUser, salt: string) => createHmac('sha256', salt).update(`atlas-session-key:${user.name}:${user.password}`).digest();
const sign = (user: AdminUser, salt: string, ts: string) => createHmac('sha256', sessionKey(user, salt)).update(`atlas-session:${user.name}:${ts}`).digest('hex');

export function makeSession(user: AdminUser, salt: string, now = Date.now()): string {
  const ts = String(now);
  return `${user.name}.${ts}.${sign(user, salt, ts)}`;
}

// Returns the username if the cookie value is valid for one of the currently configured users.
export function verifySession(value: string, users: AdminUser[], salt: string, now = Date.now()): string | null {
  const parts = value.split('.');
  if (parts.length !== 3) return null;
  const [name, tsStr, sig] = parts;
  const user = users.find((u) => u.name === name);
  if (!user || !/^\d{10,16}$/.test(tsStr)) return null;
  const ts = Number(tsStr);
  if (now - ts > SESSION_MS || ts > now + 60_000) return null;
  const a = Buffer.from(sig);
  const b = Buffer.from(sign(user, salt, tsStr));
  return a.length === b.length && timingSafeEqual(a, b) ? user.name : null;
}
