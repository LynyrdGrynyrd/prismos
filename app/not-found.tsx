import type { Metadata } from 'next';
import Link from 'next/link';
import { BrandMark } from '@/shared/components/BrandMark';

export const metadata: Metadata = {
  title: 'Not Found | PrismOS',
};

/** Outside the app shell, so it brings its own landmarks: the brand, and the main the skip link targets (C-24). */
export default function NotFound() {
  return (
    <>
      <header className="flex h-14 items-center border-b px-4">
        <Link href="/" className="flex items-center gap-2">
          <BrandMark className="h-7 w-7" />
          <span className="text-lg font-bold text-foreground">PrismOS</span>
        </Link>
      </header>
      <main id="main-content" className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
        <Link href="/dashboard" className="rounded-md bg-primary px-4 py-2 text-primary-foreground">
          Return to dashboard
        </Link>
      </main>
    </>
  );
}
