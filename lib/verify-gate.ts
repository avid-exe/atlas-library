// Server-only verification gate. A solved Turnstile challenge is exchanged for a short-lived signed pass
// so the widget only appears again after two hours of inactivity.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { verifyTurnstile } from './verify-turnstile';

const COOKIE = 'atlas_verify';
const TTL_SECONDS = 2 * 60 * 60;
const sentinel = 'verified'; // client value that means "a valid pass cookie is present"

function secret(): string {
  return process.env.IP_SALT || process.env.TURNSTILE_SECRET_KEY || '';
}

function sign(value: string): string {
  return createHmac('sha256', secret()).update(value).digest('base64url');
}

function passValue(): string {
  const exp = String(Date.now() + TTL_SECONDS * 1000);
  return `${exp}.${sign(exp)}`;
}

export function passCookie(): string {
  return `${COOKIE}=${passValue()}; Path=/; Max-Age=${TTL_SECONDS}; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;
}

function hasPass(req: Request): boolean {
  if (!secret()) return false;
  const row = (req.headers.get('cookie') ?? '').split(';').map((s) => s.trim()).find((s) => s.startsWith(`${COOKIE}=`));
  if (!row) return false;
  const [exp, sig] = row.slice(COOKIE.length + 1).split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) <= Date.now()) return false;
  const expected = sign(exp);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type Gate = { ok: boolean; cookie: string };

// Reuse the pass when it is still alive, otherwise require one fresh Turnstile solve.
export async function verifyGate(req: Request, token: string, ip: string): Promise<Gate> {
  if (hasPass(req)) return { ok: true, cookie: passCookie() };
  if (token === sentinel) return { ok: false, cookie: '' };
  if (!(await verifyTurnstile(token, ip))) return { ok: false, cookie: '' };
  return { ok: true, cookie: passCookie() };
}

// Attach the pass to every response after a successful gate, including validation errors, so a user
// never has to solve the challenge again just because a form rejected what they typed.
export function withPass(res: Response, cookie: string): Response {
  if (!cookie) return res;
  const headers = new Headers(res.headers);
  headers.set('Set-Cookie', cookie);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
