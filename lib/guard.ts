import { createHash } from 'crypto';
export const ipHash = (req: Request) => {
  const ip = req.headers.get('x-real-ip')
    || req.headers.get('x-vercel-ip')
    || (req.headers.get('x-forwarded-for') ?? 'unknown').split(',')[0].trim();
  return createHash('sha256').update(ip + (process.env.IP_SALT ?? '')).digest('hex');
};
export const hasContact = (t: string) =>
  /(\+?234|0)[789][01]\d{8}/.test(t.replace(/[\s.-]/g, '')) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(t) || /https?:\/\/|www\./i.test(t);
