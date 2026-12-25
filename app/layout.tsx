import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { headers } from 'next/headers';
import { Inter, Playfair_Display } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { ThemeProvider } from '@/composition/providers/ThemeProvider';
import { siteUrl } from '@/platform/runtime/site-url';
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

const title = 'PrismOS: Decide Which New Products to Fund';
const description =
  'Score new-product projects as a team, compare what each is likely to earn with what it still costs, and record every gate decision. Free and open source.';

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title,
  description,
  openGraph: { title, description, type: 'website', url: '/' },
  twitter: { card: 'summary', title, description },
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
    // The build id tells the service worker which build a page belongs to (public/sw.js).
    <html lang="en" data-build={process.env.NEXT_PUBLIC_BUILD_ID} suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <meta name="theme-color" content="#1e3a5f" />
      </head>
      <body className={`${inter.variable} ${playfair.variable} font-sans antialiased`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:outline-hidden"
        >
          Skip to main content
        </a>
        <ThemeProvider nonce={nonce}>
          {children}
        </ThemeProvider>
        {/* Off unless the deployer opts in, and only on Vercel, where its script is served. */}
        {process.env.VERCEL && process.env.PRISMOS_VERCEL_ANALYTICS === 'true' ? <Analytics /> : null}
      </body>
    </html>
  );
}
