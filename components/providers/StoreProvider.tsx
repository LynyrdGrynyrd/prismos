'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { toast } from 'sonner';
import { useStore } from '@/store';
import { Skeleton } from '@/components/ui/skeleton';
import { createDAL } from '@/lib/dal-factory';
import { setDAL } from '@/store/dal-provider';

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
  const pathname = usePathname();
  const isDbMode = !!process.env.NEXT_PUBLIC_AUTH_ENABLED;
  const isAuthPage =
    pathname?.startsWith('/sign-in') || pathname?.startsWith('/sign-up');

  useEffect(() => {
    async function init() {
      try {
        // Initialize DAL
        const dal = createDAL();
        setDAL(dal);

        // Migration check: localStorage → DB on first DB-mode boot
        const isDbMode = !!process.env.NEXT_PUBLIC_AUTH_ENABLED;
        if (isDbMode && typeof window !== 'undefined') {
          const migrationDone = await dal.settings.get('prismos-migration-done');
          if (!migrationDone) {
            const hasLocalData = localStorage.getItem('prismos-prism-projects');
            if (hasLocalData) {
              const { migrateLocalStorageToDb } = await import('@/lib/migrate-localstorage');
              const migrated = await migrateLocalStorageToDb(dal);
              if (migrated > 0) {
                toast.success(`Migrated ${migrated} records to database`);
              }
            } else {
              await dal.settings.set('prismos-migration-done', true);
            }
          }
        }

        const state = useStore.getState();
        // PrismOS data (DAL-backed)
        await state.loadPrismData();
        await state.loadPortfolioSettings();
        // Phase 2+ slices (DAL-backed)
        await state.loadGateReviews();
        await state.loadScenarios();
        await state.loadPostLaunchReviews();
        // UI settings — always localStorage, NOT DAL
        state.loadUiSettings();

        useStore.setState({ isHydrated: true });
      } catch (error) {
        console.error('Failed to hydrate store:', error);
        toast.error('Failed to load saved data. Starting fresh.');
        useStore.setState({ isHydrated: true });
      }
    }
    init();
  }, []);

  // In DB mode, auth pages render immediately (no hydration gate) to
  // avoid deadlock where session cookie isn't available yet.
  if (isDbMode && isAuthPage) {
    return <>{children}</>;
  }

  if (!isHydrated) {
    return <HydrationSkeleton />;
  }

  return <>{children}</>;
}
