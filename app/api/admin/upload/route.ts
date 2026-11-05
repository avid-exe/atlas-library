import { dbOn, isAdmin, sbHeaders, SB_URL } from '@/lib/db';

const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

export async function POST(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: 'Not signed in.' }, { status: 401 });
  if (!dbOn) return Response.json({ error: 'Supabase is not configured.' }, { status: 503 });
  const file = (await req.formData()).get('file');
  if (!(file instanceof File) || !TYPES[file.type]) return Response.json({ error: 'Use a PNG, JPG, WebP or GIF image.' }, { status: 400 });
  if (file.size > 3_000_000) return Response.json({ error: 'Image must be under 3 MB.' }, { status: 400 });
  const name = `${crypto.randomUUID()}.${TYPES[file.type]}`;
  const r = await fetch(`${SB_URL}/storage/v1/object/guide-images/${name}`, {
    method: 'POST', headers: { ...sbHeaders(), 'Content-Type': file.type }, body: await file.arrayBuffer(),
  });
  if (!r.ok) return Response.json({ error: 'Upload failed. Did you run supabase.sql?' }, { status: 500 });
  return Response.json({ url: `${SB_URL}/storage/v1/object/public/guide-images/${name}` });
}
