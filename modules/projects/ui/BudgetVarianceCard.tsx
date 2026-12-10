'use client';

import { MinusCircle, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useProjectBudgetVariance } from './use-budget-variance';
import { formatCurrencyShort } from '@/shared/lib/format-utils';

interface Props {
  projectId: string;
}

export function BudgetVarianceCard({ projectId }: Props) {
  const variance = useProjectBudgetVariance(projectId);

  function renderBadge() {
    if (variance == null || variance.status === 'no-data') {
      return (
        <Badge variant="secondary" className="gap-1">
          <MinusCircle className="h-3 w-3" aria-hidden="true" />
          No Budget Data
        </Badge>
      );
    }
    if (variance.status === 'on-budget') {
      return <StatusBadge tone="success">On Budget</StatusBadge>;
    }
    if (variance.status === 'over-budget') {
      const pct = variance.variancePercent != null ? `+${variance.variancePercent.toFixed(1)}%` : '';
      return (
        <StatusBadge tone="danger" icon={TrendingUp}>
          Over Budget {pct}
        </StatusBadge>
      );
    }
    // under-budget
    const pct = variance.variancePercent != null ? `${variance.variancePercent.toFixed(1)}%` : '';
    return (
      <StatusBadge tone="neutral" icon={TrendingDown}>
        Under Budget {pct}
      </StatusBadge>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Budget Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {renderBadge()}
        {variance != null && variance.status !== 'no-data' &&
          variance.totalPlanned != null &&
          variance.totalActual != null &&
          variance.varianceAbsolute != null &&
          variance.variancePercent != null && (
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Planned</dt>
                <dd className="font-medium tabular-nums">{formatCurrencyShort(variance.totalPlanned)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Actual</dt>
                <dd className="font-medium tabular-nums">{formatCurrencyShort(variance.totalActual)}</dd>
              </div>
              <div className="flex justify-between border-t pt-1">
                <dt className="text-muted-foreground">Variance</dt>
                <dd className="font-semibold tabular-nums">
                  {formatCurrencyShort(variance.varianceAbsolute)} ({variance.variancePercent > 0 ? '+' : ''}{variance.variancePercent.toFixed(1)}%)
                </dd>
              </div>
            </dl>
          )}
      </CardContent>
    </Card>
  );
}
