import '@fontsource-variable/archivo/wdth.css';
import './globals.css';
import { LOOK_SCRIPT } from '@/lib/look';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Habit tracker',
  description: "Mark off your habits each day and keep the streak going. Other people using the app can't see your habits.",
  // On an iPhone home screen: its name, and opening without the browser bar.
  appleWebApp: { capable: true, title: 'Habits', statusBarStyle: 'default' },
};

// The colour around the phone's clock and battery. A person's own colours replace it, in Tracker.
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#27346f' },
    { media: '(prefers-color-scheme: dark)', color: '#12183a' },
  ],
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body><script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />{children}</body>
    </html>
  );
}
