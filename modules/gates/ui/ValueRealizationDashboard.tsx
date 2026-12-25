'use client';

import { useMemo } from 'react';
import { CheckCircle, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import { KpiCard } from '@/shared/components/KpiCard';
import { useStore } from '@/composition/store';
import { calculatePortfolioRealization, calculateRevenueVariance, type PooledVariance } from '@/modules/gates/model/value-realization';
import { standingReview } from '@/modules/gates/model/post-launch-review';
import { MIN_CASES } from '@/modules/portfolio/model';
import type { PrismProject } from '@/modules/projects/model';
import { Badge } from '@/shared/ui/badge';
import { formatCurrency, formatPercent, NO_VALUE } from '@/shared/lib/format-utils';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { usePostLaunchReviews } from './use-post-launch-reviews';
import { Table } from '@/shared/ui/table';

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
      <Badge className="bg-success/10 text-success">
        <CheckCircle className="mr-1 h-3 w-3" aria-hidden="true" />
        Objectives Met
      </Badge>
    );
  }
  return (
    <Badge className="bg-destructive/10 text-destructive">
      <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
      Objectives Missed
    </Badge>
  );
}

/** Pooled actuals against plan, over how many projects; no verdict on fewer than MIN_CASES. */
function VarianceTile({ title, pooled, better, index }: { title: string; pooled: PooledVariance; better: 'higher' | 'lower'; index: number }) {
  const { variance, projects } = pooled;
  if (variance === null) return null;
  const good = better === 'higher' ? variance >= 0 : variance <= 0;
  return (
    <KpiCard
      title={title}
      value={signedPercent(variance)}
      tone={projects < MIN_CASES ? 'neutral' : good ? 'success' : 'danger'}
      hint={`${projects} ${projects === 1 ? 'project' : 'projects'}`}
      index={index}
    />
  );
}

export function ValueRealizationDashboard() {
  const projects = useStore((s) => s.prismProjects);
  const { reviews, hydrated: isPostLaunchReviewsHydrated } = usePostLaunchReviews();

  const metrics = useMemo(() => calculatePortfolioRealization(reviews), [reviews]);

  const launchedProjects = useMemo(
    () =>
      projects
        .filter((p) => p.stage === 'post-launch' || p.stage === 'launch')
        .map((p) => {
          return { project: p, review: standingReview(reviews, p.id) };
        }),
    [projects, reviews],
  );

  if (!isPostLaunchReviewsHydrated || reviews.length === 0) return null;

  return (
    <section aria-label="Value realization dashboard" className="space-y-6">
      <SectionHeader title="Value Realization" className="mb-0" />

      {/* KPI cards. Hit rate is on the Portfolio performance tiles, from the project flags. */}
      <div className="grid gap-4 sm:grid-cols-3">
        <VarianceTile title="Revenue vs Plan" pooled={metrics.revenue} better="higher" index={0} />
        <VarianceTile title="Cost vs Plan" pooled={metrics.cost} better="lower" index={1} />
        <KpiCard title="Projects Reviewed" value={String(metrics.reviewedProjects)} tone="neutral" index={2} />
      </div>

      {/* Launched projects table */}
      {launchedProjects.length > 0 && (
        <Table scrollLabel="Launched projects table" wrapperClassName="rounded-md border" aria-label="Launched projects value realization">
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
                      {projRev != null ? formatCurrency(projRev) : NO_VALUE}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {actRev != null ? formatCurrency(actRev) : NO_VALUE}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {variancePct != null ? (
                        <span
                          className={
                            variancePct >= 0
                              ? 'font-medium text-success'
                              : 'font-medium text-destructive'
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
        </Table>
      )}
    </section>
  );
}

