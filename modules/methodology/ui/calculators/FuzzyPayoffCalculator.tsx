'use client';

import { useState } from 'react';
import { calculateFuzzyPayoff, isFuzzyRangeOrdered } from '@/modules/financials/model';
import { FuzzyNpvFields, fuzzyNpvs, type NpvFields } from '@/modules/financials/ui/FuzzyNpvFields';
import { Button } from '@/shared/ui/button';
import { Copy } from 'lucide-react';
import { FuzzyTriangleChart } from '@/shared/components/FuzzyTriangleChart';
import { formatCurrencyCompact, formatPercent } from '@/shared/lib/format-utils';
import { copyValues } from './copy-values';

const CASE_LABELS: Record<string, string> = {
  'all-positive': 'All-Positive — full upside captured',
  'all-negative': 'All-Negative — no option value',
  'straddle-a-positive': 'Straddle (most-likely > 0) — partial upside',
  'straddle-a-negative': 'Straddle (most-likely ≤ 0) — right-tail upside only',
};

export function FuzzyPayoffCalculator() {
  const [fields, setFields] = useState<NpvFields>({ npvPessimistic: -2_000_000, npvMostLikely: 5_000_000, npvOptimistic: 15_000_000 });
  const npvs = fuzzyNpvs(fields);
  const isInvalid = npvs !== null && !isFuzzyRangeOrdered(npvs);
  const result = npvs && !isInvalid ? calculateFuzzyPayoff(npvs) : null;

  const handleCopy = () => {
    if (!result || !npvs) return;
    const { npvPessimistic: pessimistic, npvMostLikely: mostLikely, npvOptimistic: optimistic } = npvs;
    const text = [
      `Pessimistic NPV: ${formatCurrencyCompact(pessimistic)}`,
      `Most-Likely NPV: ${formatCurrencyCompact(mostLikely)}`,
      `Optimistic NPV: ${formatCurrencyCompact(optimistic)}`,
      `ROV: ${formatCurrencyCompact(result.rov)}`,
      `Success Factor: ${formatPercent(result.positiveAreaFraction * 100)}`,
      `Possibilistic Mean: ${formatCurrencyCompact(result.possibilisticMean)}`,
      `Case: ${CASE_LABELS[result.case] ?? result.case}`,
    ].join('\n');
    void copyValues(text);
  };

  return (
    <div className="space-y-6">
      <FuzzyNpvFields fields={fields} onChange={setFields} invalid={isInvalid} />

      {result && npvs && (
        <FuzzyTriangleChart
          pessimistic={npvs.npvPessimistic}
          mostLikely={npvs.npvMostLikely}
          optimistic={npvs.npvOptimistic}
          share={result.positiveAreaFraction}
        />
      )}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border bg-navy-800/5 dark:bg-slate-800/40 p-3 col-span-2 sm:col-span-2">
              <div className="text-xs text-muted-foreground mb-1">Real Option Value (ROV)</div>
              <output aria-live="polite" className="block text-2xl font-bold text-navy-800 dark:text-slate-100">
                {formatCurrencyCompact(result.rov)}
              </output>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground mb-1">Success Factor P(A⁺)</div>
              <div className="text-xl font-semibold">{formatPercent(result.positiveAreaFraction * 100)}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-xs text-muted-foreground mb-1">Possibilistic Mean</div>
              <div className="text-xl font-semibold">{formatCurrencyCompact(result.possibilisticMean)}</div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium">Case:</span> {CASE_LABELS[result.case] ?? result.case}
            </p>
            <Button variant="outline" size="sm" onClick={handleCopy} className="shrink-0 print:hidden">
              <Copy className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
              Copy Values
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
