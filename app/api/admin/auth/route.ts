import { cookies } from 'next/headers';
import { createHash, timingSafeEqual } from 'crypto';
import { dbOn, isAdmin, makeToken } from '@/lib/db';

// Rate limiting in-memory: max 5 failed attempts per IP per 15 minutes
type RateEntry = { count: number; resetAt: number };
const ipAttempts = new Map<string, RateEntry>();

function checkRateLimit(ip: string): { blocked: boolean; remainingMs?: number } {
  const now = Date.now();
  const entry = ipAttempts.get(ip);
  if (!entry) return { blocked: false };
  if (now > entry.resetAt) {
    ipAttempts.delete(ip);
    return { blocked: false };
  }
  if (entry.count >= 5) {
    return { blocked: true, remainingMs: entry.resetAt - now };
  }
  return { blocked: false };
}

function recordFailure(ip: string) {
  const now = Date.now();
  const entry = ipAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    ipAttempts.set(ip, { count: 1, resetAt: now + 15 * 60_000 });
  } else {
    entry.count += 1;
  }
}

function clearFailure(ip: string) {
  ipAttempts.delete(ip);
}

export async function GET() {
  return Response.json({ admin: await isAdmin(), configured: dbOn && !!process.env.ADMIN_PASSWORD });
}

export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  const rate = checkRateLimit(ip);
  if (rate.blocked) {
    const mins = Math.ceil((rate.remainingMs ?? 60_000) / 60_000);
    return Response.json(
      { error: `Too many sign-in attempts. Please try again in ${mins} minute${mins === 1 ? '' : 's'}.` },
      { status: 429 }
    );
  }

  const { password } = await req.json().catch(() => ({}));
  const pw = process.env.ADMIN_PASSWORD;

  if (!pw) {
    return Response.json({ error: 'ADMIN_PASSWORD is not configured on the server.' }, { status: 500 });
  }

  // Constant-time comparison
  const inputHash = createHash('sha256').update(String(password ?? '')).digest();
  const targetHash = createHash('sha256').update(pw).digest();
  const isValid = timingSafeEqual(inputHash, targetHash);

  if (!isValid) {
    recordFailure(ip);
    await new Promise((r) => setTimeout(r, 800));
    return Response.json({ error: 'Wrong password.' }, { status: 401 });
  }

  clearFailure(ip);

  (await cookies()).set('atlas_admin', makeToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return Response.json({ ok: true });
}

export async function DELETE() {
  (await cookies()).delete('atlas_admin');
  return Response.json({ ok: true });
}
