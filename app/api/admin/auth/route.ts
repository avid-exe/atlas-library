import { cookies } from 'next/headers';
import { COOKIE, adminUsers, authConfigured, getAdmin, salt } from '@/lib/admin-auth';
import { SESSION_MS, makeSession, passwordMatches } from '@/lib/admin-token';
import { dbOn } from '@/lib/db';
import { ipHash } from '@/lib/guard';
import { blockedFor, clear, fail } from '@/lib/rate';

// Rate limit failed sign-ins: max 5 per IP hash per 15 minutes (per server instance).
const MAX_FAILS = 5;
const WINDOW = 15 * 60_000;
const DUMMY = 'atlas-no-such-user-placeholder';

export async function GET() {
  const user = await getAdmin();
  return Response.json({ admin: !!user, user, configured: dbOn && authConfigured() });
}

export async function POST(req: Request) {
  if (!authConfigured()) {
    return Response.json({ error: 'Admin is not set up. Set ADMIN_USERS (or ADMIN_PASSWORD) and IP_SALT on the server.' }, { status: 500 });
  }
  const key = `login:${ipHash(req)}`;
  const wait = blockedFor(key, MAX_FAILS);
  if (wait) {
    const mins = Math.ceil(wait / 60_000);
    return Response.json({ error: `Too many sign-in attempts. Please try again in ${mins} minute${mins === 1 ? '' : 's'}.` }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const username = String(body.username ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const user = adminUsers().find((u) => u.name === username);
  // Always run one comparison, even for an unknown username, so timing does not reveal which names exist.
  const ok = passwordMatches(password, user ? user.password : DUMMY) && !!user;

  if (!ok || !user) {
    fail(key, WINDOW);
    await new Promise((r) => setTimeout(r, 800));
    return Response.json({ error: 'Wrong username or password.' }, { status: 401 });
  }

  clear(key);
  (await cookies()).set(COOKIE, makeSession(user, salt()), {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(SESSION_MS / 1000),
  });
  return Response.json({ ok: true, user: user.name });
}

export async function DELETE() {
  (await cookies()).delete(COOKIE);
  return Response.json({ ok: true });
}
