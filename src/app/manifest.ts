import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  const rtName = process.env.NEXT_PUBLIC_RT_NAME || 'Warga Kita';
  return {
    name: `Warga Kita — ${rtName}`,
    short_name: 'Warga Kita',
    description: 'Aplikasi pengelolaan RT: data warga, iuran, kas transparan, pengumuman, layanan, dan panic button.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f4f6f8',
    theme_color: '#047857',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable'
      }
    ]
  };
}
