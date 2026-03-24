import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">404</p>
      <h2 className="text-3xl font-semibold tracking-tight">Page not found</h2>
      <p className="max-w-md text-muted-foreground">
        The route you requested does not exist yet or may have been moved.
      </p>
      <Link href="/dashboard" className="rounded-md bg-primary px-4 py-2 text-primary-foreground">
        Return to dashboard
      </Link>
    </div>
  );
}
