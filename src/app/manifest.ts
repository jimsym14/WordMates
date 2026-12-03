import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'WordMates',
    short_name: 'WordMates',
    description: 'A word game to play daily, solo, or live with friends.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F2EFE6',
    theme_color: '#F2EFE6',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
