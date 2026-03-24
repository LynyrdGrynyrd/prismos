import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ClerkProvider } from '@clerk/nextjs';
import { Inter } from 'next/font/google';
import { StoreProvider } from '@/components/providers/StoreProvider';
import { SignOutCleanup } from '@/components/providers/sign-out-cleanup';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { AppShell } from '@/components/shared/AppShell';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'PrismOS',
  description: "Open-source innovation portfolio management platform based on Cooper's PRISM, ECV, and Stage-Gate frameworks.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <ClerkProvider afterSignOutUrl="/sign-in">
          <ThemeProvider>
            <StoreProvider>
              <SignOutCleanup />
              <AppShell>{children}</AppShell>
              <Toaster />
            </StoreProvider>
          </ThemeProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
