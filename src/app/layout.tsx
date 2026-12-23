import type { Metadata, Viewport } from 'next';
import './globals.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: {
    default: `${BRAND.product} — ${BRAND.productFull.split('— ')[1] ?? 'AI assistant'}`,
    template: `%s · ${BRAND.product}`,
  },
  description:
    'Zikriyon AI by ZEAIPC — a warm, witty AI assistant for writing, coding, and creative work. Ask anything in Hindi, Hinglish, or English.',
  manifest: '/manifest.json',
  applicationName: BRAND.product,
  authors: [{ name: BRAND.founder }],
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://zikriyonai.zeaipc.in'),
  icons: {
    icon: '/zikriyon.png',
    apple: '/zikriyon.png',
  },
  openGraph: {
    title: `${BRAND.product} — by ${BRAND.companyShort}`,
    description: BRAND.tagline,
    url: '/',
    siteName: BRAND.product,
    images: ['/zikriyon.png'],
  },
};

export const viewport: Viewport = {
  themeColor: '#080BFF',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

const themeScript = `(function(){try{var t=localStorage.getItem('zik-theme')||'dark';document.documentElement.setAttribute('data-theme',t);}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Header />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
