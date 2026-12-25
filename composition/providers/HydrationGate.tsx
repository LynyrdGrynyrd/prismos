'use client';

import type { ReactNode } from 'react';
import { CORE_DATA } from '@/composition/data/shared-data';
import { useStore } from '@/composition/store';
import { Skeleton } from '@/shared/ui/skeleton';

function HydrationSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-8 w-32" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-lg" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="lg:col-span-2 h-64 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    </div>
  );
}

/**
 * A skeleton until the store has loaded, then its children. Pages wrap only their data-driven
 * content in it, so a static page title is in the first HTML and paints at once. When data every
 * page needs could not be read, nothing: LoadErrorBanner, above it, says what and offers Try again.
 */
export function HydrationGate({ children }: { children: ReactNode }) {
  const isHydrated = useStore((s) => s.isHydrated);
  const failed = useStore((s) => s.loadFailures.some((kind) => CORE_DATA.includes(kind)));
  if (!isHydrated) return <HydrationSkeleton />;
  return failed ? null : children;
}
