import '@fontsource-variable/archivo/wdth.css';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Habit tracker',
  description: "Cross off your habits each day and keep the streak going. Other people using the app can't see your habits.",
  // On an iPhone home screen: its name, and opening without the browser bar.
  appleWebApp: { capable: true, title: 'Habits', statusBarStyle: 'default' },
};

// The colour around the phone's clock and battery. A person's own colours replace it, in Tracker.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffd02e' },
    { media: '(prefers-color-scheme: dark)', color: '#1c1708' },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
