'use client';

import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/shallow';
import { CheckCircle, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import { useStore } from '@/store';
import { calculatePortfolioRealization } from '@/lib/value-realization';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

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
      <h2 className="text-lg font-semibold">Value Realization</h2>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiCard
          title="Hit Rate"
          value={`${(metrics.hitRate * 100).toFixed(0)}%`}
          icon={
            metrics.hitRate >= 0.5 ? (
              <CheckCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            )
          }
          description="Projects meeting financial objectives"
        />
        <KpiCard
          title="Avg Revenue Variance"
          value={fmtPct(metrics.avgRevenueVariance)}
          icon={
            metrics.avgRevenueVariance >= 0 ? (
              <TrendingUp className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-600" aria-hidden="true" />
            )
          }
          description="Actual vs. projected revenue"
        />
        <KpiCard
          title="Avg Cost Variance"
          value={fmtPct(metrics.avgCostVariance)}
          icon={
            metrics.avgCostVariance <= 0 ? (
              <CheckCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-red-600" aria-hidden="true" />
            )
          }
          description="Actual vs. projected cost"
        />
        <KpiCard
          title="Reviews Completed"
          value={String(metrics.reviewCount)}
          icon={<CheckCircle className="h-4 w-4 text-[#1e3a5f] dark:text-slate-100" aria-hidden="true" />}
          description="Post-launch reviews on record"
        />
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

                const metObj = review?.metFinancialObjectives;

                return (
                  <tr key={project.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-2 font-medium">{project.name}</td>
                    <td className="px-4 py-2 text-right">
                      {projRev != null ? `$${projRev.toLocaleString()}` : '—'}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {actRev != null ? `$${actRev.toLocaleString()}` : '—'}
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
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {review == null ? (
                        <Badge variant="outline" className="text-muted-foreground">
                          <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                          Pending Review
                        </Badge>
                      ) : metObj === true ? (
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

// ---------------------------------------------------------------------------
// KPI card sub-component
// ---------------------------------------------------------------------------

interface KpiCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  description: string;
}

function KpiCard({ title, value, icon, description }: KpiCardProps) {
  return (
    <Card>
      <CardHeader className="pb-1 pt-4">
        <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="pb-4">
        <p className="text-2xl font-bold">{value}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}
