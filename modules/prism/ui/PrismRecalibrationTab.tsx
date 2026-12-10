'use client';

import { useMemo } from 'react';
import { AlertCircle, ArrowDown, ArrowRight, ArrowUp, CheckCircle2, HelpCircle, Info, MinusCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { useStore } from '@/composition/store';
import { calculateWeightRecalibration } from '@/modules/prism/model/weight-recalibration';
import { CitationLink } from '@/shared/components/CitationLink';
import type { CriterionRecalibration, RecalibrationConfidence } from '@/modules/prism/model/weight-recalibration';
import { NO_VALUE } from '@/shared/lib/format-utils';

const CONFIDENCE_LABEL: Record<RecalibrationConfidence, string> = {
  high: 'High',
  med: 'Med',
  low: 'Low',
  insufficient: 'Insufficient data',
};

const CONFIDENCE_ICON: Record<RecalibrationConfidence, typeof CheckCircle2> = {
  high: CheckCircle2,
  med: AlertCircle,
  low: HelpCircle,
  insufficient: MinusCircle,
};

const CONFIDENCE_BADGE: Record<RecalibrationConfidence, string> = {
  high: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300',
  med: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-300',
  low: 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300',
  insufficient: 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-500',
};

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
  const { confidence, currentWeight, suggestedWeight, predictiveAccuracy, sampleSize, highBucketSize, lowBucketSize, highHitRate, lowHitRate } = row;

  return (
    <tr className="border-b last:border-b-0">
      <td className="py-2 pr-3 align-top">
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
            {(predictiveAccuracy * 100).toFixed(0)}%
          </span>
        )}
      </td>
      <td className="py-2 pr-3 align-top">
        <Badge variant="outline" className={`inline-flex items-center gap-1 text-[10px] ${CONFIDENCE_BADGE[confidence]}`}>
          {(() => {
            const Icon = CONFIDENCE_ICON[confidence];
            return <Icon aria-hidden className="h-3 w-3" />;
          })()}
          {CONFIDENCE_LABEL[confidence]}
        </Badge>
      </td>
      <td className="py-2 align-top text-xs text-muted-foreground">
        n={sampleSize} ({highBucketSize}H / {lowBucketSize}L)
        {highHitRate !== null && lowHitRate !== null && (
          <span className="ml-1.5">
            · hit: H {(highHitRate * 100).toFixed(0)}% vs L {(lowHitRate * 100).toFixed(0)}%
          </span>
        )}
      </td>
    </tr>
  );
}

export function PrismRecalibrationTab() {
  const projects = useStore((s) => s.prismProjects);
  const result = useMemo(() => calculateWeightRecalibration(projects), [projects]);

  return (
    <div className="space-y-4">
      <Card className="border-amber-200 bg-amber-50/40 dark:border-amber-900 dark:bg-amber-950/20">
        <CardContent className="flex items-start gap-3 p-4 text-sm">
          <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="space-y-1">
            <p className="font-medium">PRISM Weight Recalibration is a PrismOS-original synthesis.</p>
            <p className="text-muted-foreground">
              Cooper has not published a weight-recalibration formula. The suggestions below come
              from comparing post-launch hit/miss outcomes against PRISM scores per criterion. The
              specific bucket thresholds, confidence bands, and adjustment factor (0.5×) are PrismOS
              UX choices — review the suggestions before changing your portfolio weights, and
              never apply automatically.
            </p>
            <p className="text-muted-foreground">
              Reviewed projects in sample: <span className="font-medium">{result.reviewedProjectCount}</span>.
              Each criterion needs ≥1 high-score (≥7) AND ≥1 low-score (≤4) reviewed project to produce
              a suggestion.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            Per-criterion suggestions
            <CitationLink
              citations={[
                {
                  source: 'PrismOS-original synthesis (not Cooper-published)',
                  note: 'Adjustment factor 0.5×, bucket thresholds ≥7 / ≤4, conservative smoothing.',
                },
                {
                  source: 'docs/research/wiki/data-flywheel.md',
                  note: 'Conceptual basis: post-launch outcomes feed back into scoring weights.',
                },
              ]}
              label="design notes"
            />
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {!result.hasAnySuggestion ? (
            <div className="flex items-start gap-2 p-6 text-sm text-muted-foreground">
              <AlertCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                No criterion has enough post-launch data yet. Complete more post-launch reviews
                (with both high-scoring and low-scoring projects) to populate suggestions.
              </span>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="py-2 pr-3 text-left font-medium">Criterion</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Current</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Suggested</th>
                  <th scope="col" className="py-2 pr-3 text-right font-medium">Predictive Δ</th>
                  <th scope="col" className="py-2 pr-3 text-left font-medium">Confidence</th>
                  <th scope="col" className="py-2 text-left font-medium">Sample</th>
                </tr>
              </thead>
              <tbody>
                {result.criteria.map((row) => (
                  <CriterionRow key={row.criterionId} row={row} />
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
