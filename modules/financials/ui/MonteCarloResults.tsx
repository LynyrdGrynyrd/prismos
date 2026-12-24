'use client';

import { BarChart2, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { formatCurrencyShort, formatDate } from '@/shared/lib/format-utils';
import { formatChance } from '@/modules/financials/model';
import type { MonteCarloResult, StoredMonteCarlo } from '@/modules/financials/model/monte-carlo-schema';
import { MonteCarloHistogram } from './MonteCarloHistogram';

/**
 * What the simulation answers and what it leaves out, shown with every result: 100% of runs above $0
 * says the average is sure to be positive, not that the project is sure to earn.
 */
function scopeNote(chanceOfGain: number | null): string {
  const own = chanceOfGain === null ? '' : ` The project itself has a ${formatChance(chanceOfGain)} chance of a gain.`;
  return `This simulates the average (ECV), not the project: each run draws every estimate on its own, and costs are fixed.${own}`;
}

type Summary = Pick<StoredMonteCarlo, 'p10' | 'p50' | 'p90' | 'mean' | 'probabilityPositive'> & { stdDev?: number };

/** To the nearest $100K or $1K: a second run moves the digits past that. */
function SummaryFigures({ summary }: { summary: Summary }) {
  const figures = [
    ['P10 (downside)', formatCurrencyShort(summary.p10)],
    ['P50 (median)', formatCurrencyShort(summary.p50)],
    ['P90 (upside)', formatCurrencyShort(summary.p90)],
    ['Mean ECV', formatCurrencyShort(summary.mean)],
    ...(summary.stdDev === undefined ? [] : [['Std Dev', formatCurrencyShort(summary.stdDev)]]),
    ['Runs above $0', formatChance(summary.probabilityPositive)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-4 @md:grid-cols-3">
      {figures.map(([term, value]) => (
        <div key={term}>
          <dt className="text-xs text-muted-foreground">{term}</dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A run just made: its histogram, its summary and the scope it holds in. */
export function RunResults({ result, chanceOfGain }: { result: MonteCarloResult; chanceOfGain: number | null }) {
  return (
    <Card>
      <CardHeader>
        <SectionHeader title="ECV Distribution" className="mb-0" />
      </CardHeader>
      <CardContent className="@container flex flex-col gap-6">
        <MonteCarloHistogram result={result} notes={scopeNote(chanceOfGain)} />
        <SummaryFigures summary={result} />
        <p className="text-sm">
          In 9 of 10 runs the average is above <span className="font-semibold tabular-nums">{formatCurrencyShort(result.p10)}</span>.
        </p>
      </CardContent>
    </Card>
  );
}

/** The saved summary, while the project still has the numbers it ran on. */
export function SavedResults({ saved, chanceOfGain, onClear }: { saved: StoredMonteCarlo; chanceOfGain: number | null; onClear: () => void }) {
  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Last Saved Results" className="mb-0" />
      </CardHeader>
      <CardContent className="@container flex flex-col items-start gap-4">
        <SummaryFigures summary={saved} />
        <p className="text-xs text-muted-foreground">{scopeNote(chanceOfGain)}</p>
        <Button type="button" variant="outline" size="sm" onClick={onClear}>
          <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Clear Saved Results
        </Button>
      </CardContent>
    </Card>
  );
}

/** A saved run whose project has changed since (`currentMonteCarlo`): its numbers no longer hold, so none show. */
export function StaleRun({ savedAt, onRunAgain, onClear }: { savedAt: string; onRunAgain: () => void; onClear: () => void }) {
  const { Icon, text, callout } = STATUS_TONE.warning;
  return (
    <div className={`flex flex-col items-start gap-3 rounded-lg border p-4 ${callout}`}>
      <p className="flex items-start gap-2 text-sm">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${text}`} aria-hidden="true" />
        <span>
          <strong>Out of date.</strong> The run saved on {formatDate(savedAt)} used numbers the project has since changed.
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={onRunAgain}>
          <BarChart2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Run Again
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onClear}>
          <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Clear
        </Button>
      </div>
    </div>
  );
}
