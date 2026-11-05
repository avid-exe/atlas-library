import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Atlas Library — UNILESA',
    short_name: 'Atlas Library',
    description: 'Verified plain-language student guides for the University of Ilesa (UNILESA).',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#242622',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}

