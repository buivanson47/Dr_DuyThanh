import type { Metadata } from 'next';
import { Be_Vietnam_Pro, IBM_Plex_Sans, Prata, Source_Serif_4 } from 'next/font/google';
import './globals.css';
import './site.css';

const sans = Be_Vietnam_Pro({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-sans', display: 'swap' });
const serif = Prata({ subsets: ['vietnamese', 'latin'], weight: '400', variable: '--font-serif', display: 'swap' });
// Site công khai và trang đăng nhập.
const siteSans = IBM_Plex_Sans({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '600'], variable: '--site-sans', display: 'swap' });
const siteSerif = Source_Serif_4({ subsets: ['vietnamese', 'latin'], weight: ['500', '600'], style: ['normal', 'italic'], variable: '--site-serif', display: 'swap', adjustFontFallback: false });

export const metadata: Metadata = { title: 'Dr. Duy Thanh', description: 'Đặt lịch tư vấn và quản lý phòng khám', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi" className={`${sans.variable} ${serif.variable} ${siteSans.variable} ${siteSerif.variable}`}><body>{children}</body></html>;
}
