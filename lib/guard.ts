import { createHash } from 'crypto';
export const ipHash = (req: Request) =>
  createHash('sha256').update((req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim() + (process.env.IP_SALT ?? '')).digest('hex');
export const hasContact = (t: string) =>
  /(\+?234|0)[789][01]\d{8}/.test(t.replace(/[\s.-]/g, '')) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(t) || /https?:\/\/|www\./i.test(t);
