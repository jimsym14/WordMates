import type { Metadata, Viewport } from 'next';
import { Fraunces, Schibsted_Grotesk, UnifrakturMaguntia } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';
import { Toaster } from '@/components/ui/toaster';
import { AuthGate } from '@/components/auth-gate';
import { themeCss } from '@/lib/themes';

const THEME_CSS = themeCss();

const display = Fraunces({
  subsets: ['latin'],
  axes: ['SOFT', 'WONK', 'opsz'],
  variable: '--font-display',
  display: 'swap',
});

const body = Schibsted_Grotesk({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const masthead = UnifrakturMaguntia({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-masthead',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'WordMates',
  description: 'A word game to play daily, solo, or live with friends.',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon.ico', sizes: '16x16 32x32 48x48' },
    ],
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: { capable: true, title: 'WordMates' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F2EFE6' },
    { media: '(prefers-color-scheme: dark)', color: '#101326' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${display.variable} ${body.variable} ${masthead.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <style id="wm-themes" dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
      </head>
      <body className="font-body antialiased">
        <Providers>
          <AuthGate>{children}</AuthGate>
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
