'use client';

import { memo } from 'react';
import {
  CheckCircle,
  XCircle,
  MinusCircle,
  ClipboardList,
} from 'lucide-react';
import { Card, CardContent } from '@/shared/ui/card';
import { formatCurrency, NO_VALUE } from '@/shared/lib/format-utils';
import type { ProjectFinancials } from '@/modules/financials/model/project-financials';
import { AI_ADOPTION_NO_ECV } from '@/modules/projects/model';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Gate label for display. */
function gateLabel(gate: number): string {
  const labels: Record<number, string> = {
    1: 'Gate 1',
    2: 'Gate 2',
    3: 'Gate 3',
    4: 'Gate 4',
    5: 'Gate 5',
  };
  return labels[gate] ?? `Gate ${gate}`;
}

/** Pick tone for positive/negative/null values. */
function valueTone(value: number | undefined | null): 'success' | 'danger' | 'neutral' {
  if (value === undefined || value === null) return 'neutral';
  return value >= 0 ? 'success' : 'danger';
}

/** Format a number, or NO_VALUE when there is none. */
function fmt(value: number | undefined | null, asCurrency = false): string {
  if (value === undefined || value === null) return NO_VALUE;
  if (asCurrency) return formatCurrency(value);
  return value.toFixed(3);
}

// ---------------------------------------------------------------------------
// ECV Metric Card sub-component
// ---------------------------------------------------------------------------

interface EcvMetricCardProps {
  title: string;
  value: string;
  tone: 'success' | 'danger' | 'neutral';
  hint?: string;
  /** If true, render as the primary (larger) card. */
  primary?: boolean;
}

function EcvMetricCard({ title, value, tone, hint, primary }: EcvMetricCardProps) {
  let Icon: typeof CheckCircle;
  let colorClasses: string;

  if (tone === 'success') {
    Icon = CheckCircle;
    colorClasses = 'text-emerald-700 dark:text-emerald-400';
  } else if (tone === 'danger') {
    Icon = XCircle;
    colorClasses = 'text-rose-700 dark:text-rose-400';
  } else {
    Icon = MinusCircle;
    colorClasses = 'text-slate-500 dark:text-slate-400';
  }

  return (
    <Card className={primary ? '@container col-span-full min-w-0' : '@container min-w-0'}>
      <CardContent className="p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        <div className="mt-2 flex min-w-0 items-center gap-2">
          <Icon
            className={`h-5 w-5 shrink-0 ${colorClasses}`}
            aria-hidden="true"
          />
          <span
            className={`whitespace-nowrap font-bold tabular-nums ${primary ? 'text-xl @xs:text-3xl' : 'text-2xl'} ${colorClasses}`}
          >
            {value}
          </span>
        </div>
        {hint ? (
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface EcvDashboardProps {
  financials: ProjectFinancials;
  gateNumber: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/** Gate 1 has no ECV: the PRISM scorecard stands alone. Shared by the ECV and Monte Carlo tabs. */
export function TooEarlyForEcv() {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-6">
        <ClipboardList className="h-6 w-6 text-amber-600" aria-hidden="true" />
        <div>
          <p className="font-semibold">Too early for ECV</p>
          <p className="text-sm text-muted-foreground">
            Gate 1 projects should be evaluated using the PRISM scorecard only.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

/** An AI-adoption project has no ECV (S-12): Cooper publishes no RAPID formula. Shared by the ECV and Monte Carlo tabs. */
export function NoEcvForAiAdoption() {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-6">
        <ClipboardList className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
        <p className="font-semibold">{AI_ADOPTION_NO_ECV}</p>
      </CardContent>
    </Card>
  );
}

/**
 * ECV Dashboard — card grid showing computed financial metrics.
 *
 * Gate 1 shows "Too early for ECV -- use scorecard" instead of numbers.
 * Color: green if positive, red if negative, muted if N/A.
 * Every status uses color + icon per StatusBadge pattern.
 *
 * @see Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.
 */
export const EcvDashboard = memo(function EcvDashboard({
  financials,
  gateNumber,
}: EcvDashboardProps) {
  if (gateNumber === 1) return <TooEarlyForEcv />;

  const { ecv, riskReturnRatio, productivityIndex, resourcesRemainingUnit } = financials;

  return (
    <div className="@container" role="region" aria-label="ECV Dashboard">
      <div className="grid gap-4 @sm:grid-cols-2">
        {/* Primary: Gate-specific ECV */}
        <EcvMetricCard
          title={`Gate-Specific ECV (${gateLabel(gateNumber)})`}
          value={fmt(ecv, true)}
          tone={valueTone(ecv)}
          hint={`Active formula: ${gateLabel(gateNumber)}`}
          primary
        />

        {/* Risk-Return Ratio */}
        <EcvMetricCard
          title="Risk-Return Ratio"
          value={fmt(riskReturnRatio)}
          tone={valueTone(riskReturnRatio)}
          hint="(P x R - C) / C"
        />

        {/* Productivity Index */}
        <EcvMetricCard
          title="Productivity Index (PI)"
          value={fmt(productivityIndex)}
          tone={valueTone(productivityIndex)}
          hint={`ECV / resources remaining (${resourcesRemainingUnit})`}
        />
      </div>
    </div>
  );
});
