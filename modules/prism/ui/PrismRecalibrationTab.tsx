'use client';

import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/shallow';
import { AlertCircle, ArrowDown, ArrowRight, ArrowUp, Info } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { useStore } from '@/composition/store';
import { finalReviewVerdicts } from '@/modules/gates/model';
import { calculateWeightRecalibration } from '@/modules/prism/model/weight-recalibration';
import { CitationLink } from '@/shared/components/CitationLink';
import { SectionHeader } from '@/shared/components/SectionHeader';
import type { CriterionRecalibration } from '@/modules/prism/model/weight-recalibration';
import { NO_VALUE, formatPercent } from '@/shared/lib/format-utils';

function DirectionIcon({ delta }: { delta: number }) {
  if (Math.abs(delta) < 0.01) {
    return <ArrowRight aria-label="No change suggested" className="h-3.5 w-3.5 text-muted-foreground" />;
  }
  if (delta > 0) {
    return <ArrowUp aria-label="Suggested increase" className="h-3.5 w-3.5 text-emerald-600" />;
  }
  return <ArrowDown aria-label="Suggested decrease" className="h-3.5 w-3.5 text-rose-600" />;
}

function CriterionRow({ row }: { row: CriterionRecalibration }) {
  const { currentWeight, suggestedWeight, predictiveAccuracy, sampleSize, highBucketSize, lowBucketSize, highHits, lowHits } = row;

  return (
    <tr className="border-b last:border-b-0">
      <td className="py-2 pl-6 pr-3 align-top">
        <div className="font-medium">{row.criterionName}</div>
        <div className="text-xs text-muted-foreground">{row.criterionId}</div>
      </td>
      <td className="py-2 pr-3 text-right align-top tabular-nums">{currentWeight.toFixed(2)}</td>
      <td className="py-2 pr-3 align-top">
        {suggestedWeight === null ? (
          <span className="text-xs text-muted-foreground">{NO_VALUE}</span>
        ) : (
          <div className="flex items-center justify-end gap-1.5">
            <DirectionIcon delta={suggestedWeight - currentWeight} />
            <span className="tabular-nums">{suggestedWeight.toFixed(2)}</span>
          </div>
        )}
      </td>
      <td className="py-2 pr-3 text-right align-top tabular-nums">
        {predictiveAccuracy === null ? (
          <span className="text-xs text-muted-foreground">{NO_VALUE}</span>
        ) : (
          <span className={predictiveAccuracy < 0 ? 'text-rose-600' : 'text-foreground'}>
            {predictiveAccuracy >= 0 ? '+' : ''}
            {formatPercent(predictiveAccuracy * 100, 0)}
          </span>
        )}
      </td>
      <td className="py-2 pr-6 align-top text-xs text-muted-foreground tabular-nums">
        n={sampleSize}: {highHits} of {highBucketSize} high met, {lowHits} of {lowBucketSize} low met
      </td>
    </tr>
  );
}

export function PrismRecalibrationTab() {
  const { projects, reviews, isPostLaunchReviewsHydrated, loadPostLaunchReviews } = useStore(
    useShallow((s) => ({
      projects: s.prismProjects,
      reviews: s.postLaunchReviews,
      isPostLaunchReviewsHydrated: s.isPostLaunchReviewsHydrated,
      loadPostLaunchReviews: s.loadPostLaunchReviews,
    })),
  );

  useEffect(() => {
    if (!isPostLaunchReviewsHydrated) void loadPostLaunchReviews();
  }, [isPostLaunchReviewsHydrated, loadPostLaunchReviews]);

  // An outcome is a Final post-launch review's verdict; an Initial review resolves nothing.
  const verdicts = useMemo(() => finalReviewVerdicts(reviews), [reviews]);
  const result = useMemo(() => calculateWeightRecalibration(projects, verdicts), [projects, verdicts]);

  // No count until the reviews are in: before, it would be stated as fact.
  if (!isPostLaunchReviewsHydrated) return null;

  return (
    <div className="space-y-4">
      <Card className="border-amber-200 bg-amber-50/40 dark:border-amber-900 dark:bg-amber-950/20">
        <CardContent className="flex items-start gap-3 p-4 text-sm">
          <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            <span className="font-medium">PrismOS convention, not a Cooper method.</span>
            <span className="text-muted-foreground"> Reviewed projects: {result.reviewedProjectCount}</span>
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <SectionHeader title="Per-criterion suggestions" className="mb-0 flex-1" />
          <CitationLink
            citations={[
              {
                source: 'PrismOS-original synthesis (not Cooper-published)',
                note: 'Adjustment factor 0.5×, bucket thresholds ≥7 / ≤4, 10 projects a bucket before a suggestion, weights scaled to sum to 10.',
              },
              {
                source: 'docs/research/wiki/data-flywheel.md',
                note: 'Conceptual basis: post-launch outcomes feed back into scoring weights.',
              },
            ]}
            label="design notes"
          />
        </CardHeader>
        <CardContent className="p-0">
          {result.reviewedProjectCount === 0 ? (
            <div className="flex items-start gap-2 p-6 text-sm text-muted-foreground">
              <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {verdicts.size === 0
                  ? 'No project has a Final post-launch review yet.'
                  : 'No project with a Final post-launch review has a complete PRISM scorecard yet.'}
              </span>
            </div>
          ) : (
            // Scrolls sideways on a phone: a named region with a tab stop lets the keyboard scroll it (C-22).
            <div
              role="region"
              aria-label="Per-criterion suggestions"
              tabIndex={0}
              className="overflow-x-auto rounded-b-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <table className="w-full text-sm">
                <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 pl-6 pr-3 text-left font-medium">Criterion</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Current</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Suggested</th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">Predictive Δ</th>
                    <th scope="col" className="py-2 pr-6 text-left font-medium">Sample</th>
                  </tr>
                </thead>
                <tbody>
                  {result.criteria.map((row) => (
                    <CriterionRow key={row.criterionId} row={row} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
