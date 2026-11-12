import { adminWrite } from '@/lib/admin-route';
import { SB_URL, sbHeaders } from '@/lib/db';

const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
const bad = (error: string, status: number) => ({ response: Response.json({ error }, { status }), audit: null });

function detectImageType(buf: Uint8Array): string | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
      buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // GIF: GIF87a or GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38 &&
      (buf[4] === 0x37 || buf[4] === 0x39) && buf[5] === 0x61) {
    return 'image/gif';
  }
  // WebP: RIFF .... WEBP
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) {
    return 'image/webp';
  }
  return null;
}

export const POST = adminWrite(async ({ req }) => {
  const file = (await req.formData().catch(() => null))?.get('file');
  if (!(file instanceof File) || !TYPES[file.type]) return bad('Use a PNG, JPG, WebP or GIF image.', 400);
  if (file.size > 3_000_000) return bad('Image must be under 3 MB.', 400);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const actualType = detectImageType(bytes);
  if (!actualType || actualType !== file.type) {
    return bad('The file content does not match the image type.', 400);
  }

  const name = `${crypto.randomUUID()}.${TYPES[actualType]}`;
  const r = await fetch(`${SB_URL}/storage/v1/object/guide-images/${name}`, {
    method: 'POST', headers: { ...sbHeaders(), 'Content-Type': actualType }, body: bytes,
  });
  if (!r.ok) return bad('Upload failed. Did you run supabase.sql?', 500);
  return {
    response: Response.json({ url: `${SB_URL}/storage/v1/object/public/guide-images/${name}` }),
    audit: { action: 'upload', table: 'storage', target: name, summary: `Uploaded image ${name} (${Math.round(file.size / 1024)} KB)` },
  };
});
