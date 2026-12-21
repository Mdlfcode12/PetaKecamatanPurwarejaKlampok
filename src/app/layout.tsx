import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'WebGIS Kecamatan Purwareja Klampok — Peta Interaktif & Pencarian Spasial',
  description:
    'Sistem Informasi Geografis berbasis web Kecamatan Purwareja Klampok, Kabupaten Banjarnegara (8 desa, 224 fasilitas, 120,72 km jalan, 9.988 bangunan, 15,23 km perairan).',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#4F3CC9',
};

const THEME_INIT_SCRIPT = `
(function () {
  try {
    var saved = localStorage.getItem('pk_webgis_theme_v1');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (saved === 'light') {
      document.documentElement.classList.remove('dark');
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakartaSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased overflow-hidden bg-[#E8ECF2] text-[#111827] transition-colors duration-200 dark:bg-[#070B14] dark:text-[#F8FAFC]">
        {children}
      </body>
    </html>
  );
}
