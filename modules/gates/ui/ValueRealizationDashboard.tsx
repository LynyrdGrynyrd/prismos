'use client';

import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/shallow';
import { CheckCircle, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import { KpiCard } from '@/shared/components/KpiCard';
import { useStore } from '@/composition/store';
import { calculatePortfolioRealization } from '@/modules/gates/model/value-realization';
import { Badge } from '@/shared/ui/badge';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { SectionHeader } from '@/shared/components/SectionHeader';

export function ValueRealizationDashboard() {
  const { reviews, projects, isPostLaunchReviewsHydrated, loadPostLaunchReviews } = useStore(
    useShallow((s) => ({
      reviews: s.postLaunchReviews,
      projects: s.prismProjects,
      isPostLaunchReviewsHydrated: s.isPostLaunchReviewsHydrated,
      loadPostLaunchReviews: s.loadPostLaunchReviews,
    })),
  );

  useEffect(() => {
    if (!isPostLaunchReviewsHydrated) {
      void loadPostLaunchReviews();
    }
  }, [isPostLaunchReviewsHydrated, loadPostLaunchReviews]);

  const metrics = useMemo(() => calculatePortfolioRealization(reviews), [reviews]);

  const launchedProjects = useMemo(
    () =>
      projects
        .filter((p) => p.stage === 'post-launch' || p.stage === 'launch')
        .map((p) => {
          const review = reviews.find((r) => r.projectId === p.id);
          return { project: p, review };
        }),
    [projects, reviews],
  );

  if (!isPostLaunchReviewsHydrated || reviews.length === 0) return null;

  const fmtPct = (v: number) => {
    const sign = v >= 0 ? '+' : '';
    return `${sign}${(v * 100).toFixed(1)}%`;
  };

  return (
    <section aria-label="Value realization dashboard" className="space-y-6">
      <SectionHeader title="Value Realization" className="mb-0" />

      {/* KPI cards. Hit rate is on the Portfolio performance tiles, from the project flags. */}
      <div className="grid gap-4 sm:grid-cols-3">
        {metrics.avgRevenueVariance !== null && (
          <KpiCard
            title="Avg Revenue Variance"
            value={fmtPct(metrics.avgRevenueVariance)}
            tone={metrics.avgRevenueVariance >= 0 ? 'emerald' : 'rose'}
            index={0}
          />
        )}
        {metrics.avgCostVariance !== null && (
          <KpiCard
            title="Avg Cost Variance"
            value={fmtPct(metrics.avgCostVariance)}
            tone={metrics.avgCostVariance <= 0 ? 'emerald' : 'rose'}
            index={1}
          />
        )}
        <KpiCard title="Reviews Completed" value={String(metrics.reviewCount)} tone="slate" index={2} />
      </div>

      {/* Launched projects table */}
      {launchedProjects.length > 0 && (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm" aria-label="Launched projects value realization">
            <thead>
              <tr className="border-b bg-muted/50 text-left text-xs font-medium text-muted-foreground">
                <th className="px-4 py-2">Project</th>
                <th className="px-4 py-2 text-right">Projected Revenue</th>
                <th className="px-4 py-2 text-right">Actual Revenue</th>
                <th className="px-4 py-2 text-right">Revenue Variance</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {launchedProjects.map(({ project, review }) => {
                const projRev = review?.projectedRevenue12m;
                const actRev = review?.actualRevenue12m;
                const variancePct =
                  projRev != null && actRev != null && projRev !== 0
                    ? (actRev - projRev) / projRev
                    : null;


                return (
                  <tr key={project.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{project.name}</td>
                    <td className="px-4 py-2 text-right">
                      {projRev != null ? `$${projRev.toLocaleString()}` : NO_VALUE}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {actRev != null ? `$${actRev.toLocaleString()}` : NO_VALUE}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {variancePct != null ? (
                        <span
                          className={
                            variancePct >= 0
                              ? 'font-medium text-emerald-700 dark:text-emerald-400'
                              : 'font-medium text-red-700 dark:text-red-400'
                          }
                        >
                          {variancePct >= 0 ? (
                            <TrendingUp className="mr-1 inline h-3 w-3" aria-hidden="true" />
                          ) : (
                            <TrendingDown className="mr-1 inline h-3 w-3" aria-hidden="true" />
                          )}
                          {fmtPct(variancePct)}
                        </span>
                      ) : (
                        NO_VALUE
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {/* The project flags are the record of a review; older reviews have no form data. */}
                      {!project.postLaunchReviewComplete ? (
                        <Badge variant="outline" className="text-muted-foreground">
                          <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                          Pending Review
                        </Badge>
                      ) : project.hitRateMet === true ? (
                        <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
                          <CheckCircle className="mr-1 h-3 w-3" aria-hidden="true" />
                          Objectives Met
                        </Badge>
                      ) : (
                        <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                          <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                          Objectives Missed
                        </Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

