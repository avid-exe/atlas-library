import { cookies } from 'next/headers';
import { createHmac } from 'crypto';
import { COOKIE, adminUsers, authConfigured, getAdmin, salt } from '@/lib/admin-auth';
import { SESSION_MS, makeSession, passwordMatches } from '@/lib/admin-token';
import { dbOn } from '@/lib/db';
import { ipHash } from '@/lib/guard';
import { consumeLimits, limitResponse } from '@/lib/shared-rate';

// Count all attempts before password verification, across every server instance.
const WINDOW_SECONDS = 15 * 60;
const DUMMY = 'atlas-no-such-user-placeholder';

export async function GET() {
  const user = await getAdmin();
  return Response.json({ admin: !!user, user, configured: dbOn && authConfigured() });
}

export async function POST(req: Request) {
  if (!authConfigured()) {
    return Response.json({ error: 'Admin is not set up. Set ADMIN_USERS (or ADMIN_PASSWORD) and IP_SALT on the server.' }, { status: 500 });
  }
  const body = (await req.json().catch(() => null)) ?? {};
  const username = String(body.username ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  const account = createHmac('sha256', salt()).update(username).digest('hex');
  const limited = limitResponse(await consumeLimits([
    { key: `login:ip:${ipHash(req)}`, limit: 5, windowSeconds: WINDOW_SECONDS },
    { key: `login:account:${account}`, limit: 10, windowSeconds: WINDOW_SECONDS },
  ]));
  if (limited) return limited;
  const user = adminUsers().find((u) => u.name === username);
  // Always run one comparison, even for an unknown username, so timing does not reveal which names exist.
  const ok = passwordMatches(password, user ? user.password : DUMMY) && !!user;

  if (!ok || !user) {
    await new Promise((r) => setTimeout(r, 800));
    return Response.json({ error: 'Wrong username or password.' }, { status: 401 });
  }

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
