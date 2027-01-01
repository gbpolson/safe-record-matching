import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import type { ReactNode } from 'react';
import Shell from '@/components/Shell';
import { StoreProvider } from '@/components/Store';
import './globals.css';

const face = Archivo({ subsets: ['latin'], axes: ['wdth'], display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'One Customer, Five Systems', template: '%s | One Customer, Five Systems' },
  description: 'The same customer in five systems, with five different IDs, linked without guessing. A demo with made-up data.',
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f1f3f7' }, { media: '(prefers-color-scheme: dark)', color: '#0f1322' }] };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body className={face.className}><StoreProvider><Shell>{children}</Shell></StoreProvider></body></html>;
}
