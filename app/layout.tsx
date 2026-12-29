import '@fontsource-variable/archivo/wdth.css';
import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Habit tracker',
  description: 'Cross off your habits each day and keep the streak going. Your habits are private to you.',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
