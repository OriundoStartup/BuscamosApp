import { MetadataRoute } from 'next';
import { SITE_CONFIG } from '@/lib/config/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_CONFIG.appName} – Adultos Mayores`,
    short_name: 'Búsqueda Mayores',
    description: 'Plataforma comunitaria de respuesta rápida para extravíos de personas mayores en Chile.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0F172A',
    theme_color: '#DC2626',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}

