import type { MetadataRoute } from 'next';

/** What a phone uses when someone adds the app to their home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Habit tracker',
    short_name: 'Habits', // fits under the icon
    description: 'Cross off your habits each day and keep the streak going.',
    start_url: '/',
    scope: '/',
    display: 'standalone', // full screen, without the browser bar
    background_color: '#ffd02e',
    theme_color: '#ffd02e',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
