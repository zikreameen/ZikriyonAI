import type { Metadata, Viewport } from 'next';
import '@/styles/legacy.css';
import '@/styles/features.css';
import '@/styles/app.css';
import AppHeader from '@/components/legacy/AppHeader';
import Splash from '@/components/legacy/Splash';
import Toasts from '@/components/legacy/Toasts';
import AppDrawer from '@/components/legacy/AppDrawer';
import AppModals from '@/components/legacy/AppModals';

export const metadata: Metadata = {
  title: 'Zikriyon AI — The Element of Intelligence',
  description:
    'Zikriyon is an AI-powered intelligence platform offering modern tools, automation, and smart digital solutions.',
  keywords: [
    'Zikriyon AI',
    'Zikriyon AI',
    'The Element of Intelligence',
    'AI tools',
    'artificial intelligence',
    'automation',
    'ZEAIPC ai',
    'Zikriyon ai by ZEAIPC',
  ],
  authors: [{ name: 'Zikriyon AI by ZEAIPC' }],
  manifest: '/manifest.json',
  applicationName: 'Zikriyon AI',
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://zikriyonai.zeaipc.in'),
  icons: { icon: '/zikriyon.png', apple: '/zikriyon.png' },
  openGraph: {
    title: 'Zikriyon AI — The Element of Intelligence',
    description: 'An AI-powered intelligence platform by ZEAIPC.',
    url: '/',
    siteName: 'Zikriyon AI',
    images: ['/zikriyon.png'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#080BFF',
};

const themeScript = `(function(){try{
var t=localStorage.getItem('zik-theme')||'light';document.body.setAttribute('data-theme',t);
var a1=localStorage.getItem('zik-accent1'),a2=localStorage.getItem('zik-accent2');
if(a1)document.documentElement.style.setProperty('--primary',a1);
if(a2)document.documentElement.style.setProperty('--primary-2',a2);
}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0,0"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body data-theme="light" suppressHydrationWarning>
        <Splash />
        <AppHeader />
        <AppDrawer />
        <AppModals />
        {children}
        <Toasts />
      </body>
    </html>
  );
}
