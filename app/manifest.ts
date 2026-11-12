import type { MetadataRoute } from 'next';

// Colours are the --background and --primary design tokens in app/globals.css, as hex.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Atlas Library',
    short_name: 'Atlas Library',
    description: 'Verified plain-language student guides for the University of Ilesa (UNILESA).',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f7faff',
    theme_color: '#f7faff',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
