import type { Metadata } from 'next';
import '@fontsource/playfair-display/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/600-italic.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import 'material-symbols/outlined.css';
import './globals.css';
import { DevInspectorWrapper } from './DevInspectorWrapper';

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
    <html lang="id">
      <body className="bg-[#fcf9f4] text-[#1c1c19] antialiased">
        {children}
        <DevInspectorWrapper />
      </body>
    </html>
  );
}
