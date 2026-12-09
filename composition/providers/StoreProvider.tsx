'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import { Skeleton } from '@/shared/ui/skeleton';
import { createDAL } from '@/composition/data/dal-factory';
import { setDAL } from '@/composition/store/dal-provider';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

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

export function StoreProvider({ children }: { children: ReactNode }) {
  const isHydrated = useStore((s) => s.isHydrated);

  useEffect(() => {
    async function init() {
      try {
        // Initialize DAL
        const dal = createDAL();
        setDAL(dal);

        // Migration check: localStorage → DB on first DB-mode boot
        const isDbMode = isAuthEnabled();
        if (isDbMode && typeof window !== 'undefined') {
          const migrationDone = await dal.settings.get('prismos-migration-done');
          if (!migrationDone) {
            const hasLocalData = localStorage.getItem('prismos-prism-projects');
            if (hasLocalData) {
              const { migrateLocalStorageToDb } = await import('@/composition/data/migrate-localstorage');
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
        state.loadUiSettings();

        // Settings are read from the portfolio record, which a first visit seeds
        // in loadPrismData, so they load after it.
        await state.loadPrismData(DEMO_SETS[0]);
        await state.loadPortfolioSettings();

        useStore.setState({ isHydrated: true });
      } catch (error) {
        console.error('Failed to hydrate store:', error);
        toast.error('Failed to load saved data. Starting fresh.');
        useStore.setState({ isHydrated: true });
      }
    }
    init();
  }, []);

  if (!isHydrated) {
    return <HydrationSkeleton />;
  }

  return <>{children}</>;
}
