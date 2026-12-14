'use client';

import { useState } from 'react';
import { calculateFuzzyPayoff } from '@/modules/financials/model';
import { Label } from '@/shared/ui/label';
import { Button } from '@/shared/ui/button';
import { Copy, Check } from 'lucide-react';
import { FuzzyTriangleChart } from '@/shared/components/FuzzyTriangleChart';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { formatCurrencyCompact, formatPercent } from '@/shared/lib/format-utils';

const CASE_LABELS: Record<string, string> = {
  'all-positive': 'All-Positive — full upside captured',
  'all-negative': 'All-Negative — no option value',
  'straddle-a-positive': 'Straddle (most-likely > 0) — partial upside',
  'straddle-a-negative': 'Straddle (most-likely ≤ 0) — right-tail upside only',
};

export function FuzzyPayoffCalculator() {
  // A field holds its text until it reads as a number, so "-" and "12." survive typing.
  const [pessimisticInput, setPessimistic] = useState<number | string>(-2_000_000);
  const [mostLikelyInput, setMostLikely] = useState<number | string>(5_000_000);
  const [optimisticInput, setOptimistic] = useState<number | string>(15_000_000);
  const [copied, setCopied] = useState(false);

  const npvs =
    typeof pessimisticInput === 'number' && typeof mostLikelyInput === 'number' && typeof optimisticInput === 'number'
      ? { pessimistic: pessimisticInput, mostLikely: mostLikelyInput, optimistic: optimisticInput }
      : null;
  const isInvalid =
    npvs !== null &&
    (npvs.optimistic <= npvs.pessimistic || npvs.mostLikely < npvs.pessimistic || npvs.mostLikely > npvs.optimistic);

  const result =
    npvs && !isInvalid
      ? calculateFuzzyPayoff({ npvPessimistic: npvs.pessimistic, npvMostLikely: npvs.mostLikely, npvOptimistic: npvs.optimistic })
      : null;

  const handleCopy = () => {
    if (!result || !npvs) return;
    const { pessimistic, mostLikely, optimistic } = npvs;
    const text = [
      `Pessimistic NPV: ${formatCurrencyCompact(pessimistic)}`,
      `Most-Likely NPV: ${formatCurrencyCompact(mostLikely)}`,
      `Optimistic NPV: ${formatCurrencyCompact(optimistic)}`,
      `ROV: ${formatCurrencyCompact(result.rov)}`,
      `Success Factor: ${formatPercent(result.positiveAreaFraction * 100)}`,
      `Possibilistic Mean: ${formatCurrencyCompact(result.possibilisticMean)}`,
      `Case: ${CASE_LABELS[result.case] ?? result.case}`,
    ].join('\n');
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="space-y-6">
      {/* Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="fpom-pess">Pessimistic NPV ($)</Label>
          <MoneyInput
            id="fpom-pess"
            value={pessimisticInput}
            onChange={setPessimistic}
            aria-invalid={isInvalid || undefined}
            aria-describedby={isInvalid ? 'fpom-range-error' : undefined}
            className="tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fpom-ml">Most-Likely NPV ($)</Label>
          <MoneyInput
            id="fpom-ml"
            value={mostLikelyInput}
            onChange={setMostLikely}
            aria-invalid={isInvalid || undefined}
            aria-describedby={isInvalid ? 'fpom-range-error' : undefined}
            className="tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fpom-opt">Optimistic NPV ($)</Label>
          <MoneyInput
            id="fpom-opt"
            value={optimisticInput}
            onChange={setOptimistic}
            aria-invalid={isInvalid || undefined}
            aria-describedby={isInvalid ? 'fpom-range-error' : undefined}
            className="tabular-nums"
          />
        </div>
      </div>

      {isInvalid && (
        <p id="fpom-range-error" role="alert" className="text-sm text-destructive">
          Pessimistic must be below optimistic, with most likely between them.
        </p>
      )}

      {result && npvs && (
        <FuzzyTriangleChart
          pessimistic={npvs.pessimistic}
          mostLikely={npvs.mostLikely}
          optimistic={npvs.optimistic}
          share={result.positiveAreaFraction}
        />
      )}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-lg border bg-navy-800/5 dark:bg-slate-800/40 p-3 col-span-2 sm:col-span-2">
              <div className="text-xs text-muted-foreground mb-1">Real Option Value (ROV)</div>
              <div className="text-2xl font-bold text-navy-800 dark:text-slate-100">{formatCurrencyCompact(result.rov)}</div>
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
            <Button variant="outline" size="sm" onClick={handleCopy} className="shrink-0">
              {copied ? <Check className="h-3.5 w-3.5 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
              {copied ? 'Copied' : 'Copy Values'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
