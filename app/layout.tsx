import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Inter } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { StoreProvider } from '@/components/providers/StoreProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { AppShell } from '@/components/shared/AppShell';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'PrismOS — Open-Source Innovation Portfolio Management',
  description:
    "Score projects with Cooper's PRISM model, calculate Expected Commercial Value, manage innovation portfolios. Free, open-source, MIT licensed.",
  openGraph: {
    title: 'PrismOS — Open-Source Innovation Portfolio Management',
    description:
      "Score projects with Cooper's PRISM model, calculate Expected Commercial Value, manage innovation portfolios. Free, open-source, MIT licensed.",
    type: 'website',
    url: 'https://prismos.vercel.app',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PrismOS — Open-Source Innovation Portfolio Management',
    description:
      "Score projects with Cooper's PRISM model, calculate Expected Commercial Value, manage innovation portfolios. Free, open-source, MIT licensed.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <meta name="theme-color" content="#1e3a5f" />
      </head>
      <body className={`${inter.variable} font-sans antialiased`}>
        <ThemeProvider>
          <StoreProvider>
            <AppShell>{children}</AppShell>
            <Toaster />
          </StoreProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
