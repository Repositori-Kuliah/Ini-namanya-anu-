import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './material-symbols.css';
import './globals.css';
import { DevInspectorWrapper } from './DevInspectorWrapper';
import { publicAsset } from '../src/lib/publicAsset';

const playfair = localFont({
  src: [
    { path: '../node_modules/@fontsource/playfair-display/files/playfair-display-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../node_modules/@fontsource/playfair-display/files/playfair-display-latin-700-normal.woff2', weight: '700', style: 'normal' },
    { path: '../node_modules/@fontsource/playfair-display/files/playfair-display-latin-600-italic.woff2', weight: '600', style: 'italic' },
  ],
  variable: '--font-playfair',
  display: 'swap',
  preload: true,
});

const jakarta = localFont({
  src: [
    { path: '../node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-jakarta',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  title: 'Rawon Gusti Surabaya — POS & Self-Ordering',
  description: 'Sistem POS, manajemen meja, Kitchen Display, dan pemesanan mandiri QR meja untuk Rawon Gusti Surabaya.',
  icons: {
    icon: '/favicon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={`${playfair.variable} ${jakarta.variable}`}>
      <body className="bg-[#fcf9f4] text-[#1c1c19] antialiased">
        <link
          rel="preload"
          as="image"
          href={publicAsset('/images/hero-rawon.avif')}
          type="image/avif"
          media="(min-width: 1024px)"
          fetchPriority="high"
        />
        {children}
        <DevInspectorWrapper />
      </body>
    </html>
  );
}