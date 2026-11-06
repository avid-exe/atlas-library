// Regenerates the PNG app icons from public/logo-mark.svg. Run: npm run icons
// Colours are the --background and --primary tokens from app/globals.css.
import { mkdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';

const BG = '#f7faff';
const FG = '#242622';
// Crop the viewBox to the drawn shapes so the mark is optically centred, and give it a real colour.
const mark = Buffer.from(readFileSync('public/logo-mark.svg', 'utf8').replace('viewBox="0 0 32 32"', 'viewBox="3 2 26 25.5"').replace('currentColor', FG));

async function glyph(px) {
  return sharp(mark, { density: 1200 }).resize(px, px, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}
// Opaque square with the mark centred. `scale` is how much of the square the mark fills.
async function square(size, scale, out) {
  await sharp({ create: { width: size, height: size, channels: 4, background: BG } })
    .composite([{ input: await glyph(Math.round(size * scale)), gravity: 'center' }])
    .png().toFile(out);
  console.log('wrote', out);
}

mkdirSync('public/icons', { recursive: true });
await square(192, 0.62, 'public/icons/icon-192.png');
await square(512, 0.62, 'public/icons/icon-512.png');
// Maskable icons are cropped to a circle by some launchers: keep the mark inside the central 80% safe zone.
await square(512, 0.5, 'public/icons/icon-maskable-512.png');
await square(180, 0.62, 'app/apple-icon.png');
// Android notification badge: transparent background, the mark alone (only its shape is used).
await sharp({ create: { width: 96, height: 96, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: await glyph(80), gravity: 'center' }]).png().toFile('public/icons/badge-96.png');
console.log('wrote public/icons/badge-96.png');
