import { adminWrite } from '@/lib/admin-route';
import { SB_URL, sbHeaders } from '@/lib/db';

const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const bad = (error: string, status: number) => ({ response: Response.json({ error }, { status }), audit: null });

export const POST = adminWrite(async ({ req }) => {
  const file = (await req.formData().catch(() => null))?.get('file');
  if (!(file instanceof File) || !TYPES[file.type]) return bad('Use a PNG, JPG, WebP or GIF image.', 400);
  if (file.size > 3_000_000) return bad('Image must be under 3 MB.', 400);
  const name = `${crypto.randomUUID()}.${TYPES[file.type]}`;
  const r = await fetch(`${SB_URL}/storage/v1/object/guide-images/${name}`, {
    method: 'POST', headers: { ...sbHeaders(), 'Content-Type': file.type }, body: await file.arrayBuffer(),
  });
  if (!r.ok) return bad('Upload failed. Did you run supabase.sql?', 500);
  return {
    response: Response.json({ url: `${SB_URL}/storage/v1/object/public/guide-images/${name}` }),
    audit: { action: 'upload', table: 'storage', target: name, summary: `Uploaded image ${name} (${Math.round(file.size / 1024)} KB)` },
  };
});
