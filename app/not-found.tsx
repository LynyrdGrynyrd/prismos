import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Not Found | PrismOS',
};

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <Link href="/dashboard" className="rounded-md bg-primary px-4 py-2 text-primary-foreground">
        Return to dashboard
      </Link>
    </div>
  );
}
