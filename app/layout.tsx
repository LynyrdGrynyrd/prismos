import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { Inter, Playfair_Display } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { ThemeProvider } from '@/composition/providers/ThemeProvider';
import { siteUrl } from '@/platform/runtime/site-url';
import { Toaster } from '@/shared/ui/sonner';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: 'PrismOS — Open-Source Innovation Portfolio Management',
  description:
    "Score projects with Cooper's PRISM model, calculate Expected Commercial Value, manage innovation portfolios. Free, open-source, MIT licensed.",
  openGraph: {
    title: 'PrismOS — Open-Source Innovation Portfolio Management',
    description:
      "Score projects with Cooper's PRISM model, calculate Expected Commercial Value, manage innovation portfolios. Free, open-source, MIT licensed.",
    type: 'website',
    url: '/',
  },
  twitter: {
    card: 'summary',
    title: 'PrismOS — Open-Source Innovation Portfolio Management',
    description:
      "Score projects with Cooper's PRISM model, calculate Expected Commercial Value, manage innovation portfolios. Free, open-source, MIT licensed.",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  // Reading the per-request nonce set by proxy.ts makes every page render
  // per request, which the nonce-based CSP requires.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <meta name="theme-color" content="#1e3a5f" />
      </head>
      <body className={`${inter.variable} ${playfair.variable} font-sans antialiased`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-navy-800 focus:px-4 focus:py-2 focus:text-white focus:outline-hidden"
        >
          Skip to main content
        </a>
        <ThemeProvider nonce={nonce}>
          {children}
          <Toaster />
        </ThemeProvider>
        {/* Off unless the deployer opts in, and only on Vercel, where its script is served. */}
        {process.env.VERCEL && process.env.PRISMOS_VERCEL_ANALYTICS === 'true' ? <Analytics /> : null}
      </body>
    </html>
  );
}
