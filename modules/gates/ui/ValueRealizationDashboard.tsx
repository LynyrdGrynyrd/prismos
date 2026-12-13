'use client';

import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/shallow';
import { CheckCircle, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import { KpiCard } from '@/shared/components/KpiCard';
import { useStore } from '@/composition/store';
import { calculatePortfolioRealization, calculateRevenueVariance } from '@/modules/gates/model/value-realization';
import type { PrismProject } from '@/modules/projects/model';
import { Badge } from '@/shared/ui/badge';
import { formatPercent, NO_VALUE } from '@/shared/lib/format-utils';
import { SectionHeader } from '@/shared/components/SectionHeader';

/** A fraction as a signed percent: 0.05 shows "+5.0%", -0.2 shows "-20.0%". */
const signedPercent = (fraction: number) => `${fraction >= 0 ? '+' : ''}${formatPercent(fraction * 100)}`;

/** The project flags are the record of a review; older reviews have no form data. */
function ReviewStatusBadge({ project }: { project: PrismProject }) {
  if (!project.postLaunchReviewComplete) {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
        Pending Review
      </Badge>
    );
  }
  if (project.hitRateMet === true) {
    return (
      <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">
        <CheckCircle className="mr-1 h-3 w-3" aria-hidden="true" />
        Objectives Met
      </Badge>
    );
  }
  return (
    <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
      <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
      Objectives Missed
    </Badge>
  );
}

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

  return (
    <section aria-label="Value realization dashboard" className="space-y-6">
      <SectionHeader title="Value Realization" className="mb-0" />

      {/* KPI cards. Hit rate is on the Portfolio performance tiles, from the project flags. */}
      <div className="grid gap-4 sm:grid-cols-3">
        {metrics.avgRevenueVariance !== null && (
          <KpiCard
            title="Avg Revenue Variance"
            value={signedPercent(metrics.avgRevenueVariance)}
            tone={metrics.avgRevenueVariance >= 0 ? 'emerald' : 'rose'}
            index={0}
          />
        )}
        {metrics.avgCostVariance !== null && (
          <KpiCard
            title="Avg Cost Variance"
            value={signedPercent(metrics.avgCostVariance)}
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
                  projRev != null && actRev != null ? calculateRevenueVariance(actRev, projRev).variancePercent : null;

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
                          {signedPercent(variancePct)}
                        </span>
                      ) : (
                        NO_VALUE
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <ReviewStatusBadge project={project} />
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

