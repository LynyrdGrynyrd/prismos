'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { SEED_DATA } from '@/data/seed';
import { useStore } from '@/store';
import { setRepo } from '@/store/repo-ref';
import { Skeleton } from '@/components/ui/skeleton';

function HydrationSkeleton() {
  return (
    <div className="flex h-screen w-full">
      {/* Sidebar skeleton */}
      <div className="w-64 border-r p-4 space-y-3 shrink-0">
        <Skeleton className="h-8 w-36" />
        <div className="space-y-2 pt-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
      {/* Main content skeleton */}
      <div className="flex-1 p-6 space-y-6 overflow-hidden">
        {/* Header bar */}
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-8 w-32" />
        </div>
        {/* Stat cards row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
        {/* Chart area */}
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="col-span-2 h-64 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
        {/* Table rows */}
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const isHydrated = useStore((s) => s.isHydrated);

  useEffect(() => {
    async function hydrate() {
      const { createRepo } = await import('@/repo');
      const repo = await createRepo(SEED_DATA);
      setRepo(repo);

      const [projects, portfolioConfig, ideas, fundingOpportunities, impactEntries, gateDecisions, partners] = await Promise.all([
        repo.projects.list(),
        repo.portfolioConfig.get(),
        repo.ideas.list(),
        repo.fundingOpportunities.list(),
        repo.impactEntries.list(),
        repo.gateDecisions.list(),
        repo.partners.list(),
      ]);

      useStore.setState({
        projects,
        portfolioConfig,
        ideas,
        fundingOpportunities,
        impactEntries,
        gateDecisions,
        governanceEvents: portfolioConfig.governanceEvents,
        generatedReports: portfolioConfig.generatedReports,
        partners,
        isHydrated: true,
      });

      // PrismOS slices — load from localStorage independently of the repo
      useStore.getState().loadPrismData();
      useStore.getState().loadPortfolioSettings();
      useStore.getState().loadUiSettings();
    }

    hydrate().catch((error) => {
      console.error('Failed to hydrate store:', error);
      toast.error('Failed to load saved data. Starting fresh.');
    });
  }, []);

  if (!isHydrated) {
    return <HydrationSkeleton />;
  }

  return <>{children}</>;
}
