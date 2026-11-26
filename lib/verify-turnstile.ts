// Server-only Cloudflare Turnstile verification.
// Fails closed: any network error, timeout, bad response or missing secret returns false.
const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return false;

  const form = new FormData();
  form.append('secret', secret);
  form.append('response', token);
  if (ip) form.append('remoteip', ip);

  try {
    const r = await fetch(SITEVERIFY, {
      method: 'POST',
      body: form,
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return false;
    const j = await r.json() as { success?: boolean };
    return j.success === true;
  } catch {
    return false;
  }
}
