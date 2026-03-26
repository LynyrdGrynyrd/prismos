'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/store';
import { Skeleton } from '@/components/ui/skeleton';

function HydrationSkeleton() {
  return (
    <div className="flex h-screen w-full">
      {/* Sidebar skeleton */}
      <div className="w-64 border-r p-4 space-y-3 shrink-0">
        <Skeleton className="h-8 w-36" />
        <div className="space-y-2 pt-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
      {/* Main content skeleton */}
      <div className="flex-1 p-6 space-y-6 overflow-hidden">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-8 w-32" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="col-span-2 h-64 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const isHydrated = useStore((s) => s.isHydrated);

  useEffect(() => {
    try {
      // PrismOS only — load PRISM projects, financials, portfolio settings from localStorage
      useStore.getState().loadPrismData();
      useStore.getState().loadPortfolioSettings();
      useStore.getState().loadUiSettings();
      // Phase 2+ slices with independent localStorage keys
      useStore.getState().loadGateReviews();
      useStore.getState().loadScenarios();
      useStore.getState().loadPostLaunchReviews();
      useStore.setState({ isHydrated: true });
    } catch (error) {
      console.error('Failed to hydrate store:', error);
      toast.error('Failed to load saved data. Starting fresh.');
      useStore.setState({ isHydrated: true });
    }
  }, []);

  if (!isHydrated) {
    return <HydrationSkeleton />;
  }

  return <>{children}</>;
}
