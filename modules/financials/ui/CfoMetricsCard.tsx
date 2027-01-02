'use client';

import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { NO_VALUE, formatCurrency, formatPercent } from '@/shared/lib/format-utils';
import { deriveCfoMetrics, type ProjectFinancials } from '@/modules/financials/model';

function Metric({ term, value, children }: { term: string; value: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{term}</dt>
      <dd className="mt-1 text-lg font-bold tabular-nums">{value}</dd>
      <dd className="text-xs text-muted-foreground">{children}</dd>
    </div>
  );
}

/**
 * Unrisked full-project NPV, IRR, and discounted payback period for CFO conversations.
 * Kept visibly separate from Cooper's gate-specific ECV and PI formulas.
 */
export function CfoMetricsCard({ financials }: { financials: ProjectFinancials }) {
  const { totalInvestment, unriskedNpv, irr, discountedPaybackYears } = deriveCfoMetrics(financials);
  const missingInputs = totalInvestment <= 0 || financials.cashFlows.length === 0;

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Unrisked Financial Metrics" className="mb-0" />
      </CardHeader>
      <CardContent className="@container flex flex-col gap-4">
        <dl className="grid gap-4 @sm:grid-cols-3">
          <Metric
            term="Unrisked NPV"
            value={unriskedNpv === null ? NO_VALUE : formatCurrency(unriskedNpv)}
          >
            {missingInputs ? 'Needs costs and cash flows' : `PV less ${formatCurrency(totalInvestment)} total cost`}
          </Metric>
          <Metric
            term="IRR"
            value={irr === null ? NO_VALUE : formatPercent(irr * 100, 1)}
          >
            {missingInputs ? 'Needs costs and cash flows' : irr === null ? 'No sign change' : 'Full-project return'}
          </Metric>
          <Metric
            term="Discounted Payback"
            value={discountedPaybackYears === null ? NO_VALUE : `${discountedPaybackYears.toFixed(1)} yrs`}
          >
            {missingInputs
              ? 'Needs costs and cash flows'
              : discountedPaybackYears === null
                ? 'No payback in forecast'
                : `At ${formatPercent(financials.discountRate * 100, 1)} discount`}
          </Metric>
        </dl>
        <p className="text-xs text-muted-foreground">
          Unrisked full-project totals before stage probabilities, separate from gate-specific ECV.
        </p>
      </CardContent>
    </Card>
  );
}
