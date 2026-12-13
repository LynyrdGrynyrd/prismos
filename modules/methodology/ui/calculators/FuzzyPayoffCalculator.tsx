'use client';

import { useMemo, useState } from 'react';
import { calculateFuzzyPayoff } from '@/modules/financials/model';
import { Label } from '@/shared/ui/label';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { Copy, Check } from 'lucide-react';
import { FuzzyTriangleChart } from '@/shared/components/FuzzyTriangleChart';
import { formatCurrencyCompact, formatPercent } from '@/shared/lib/format-utils';

/** Format a number with commas for display in inputs */
const fmtInput = (n: number) => n.toLocaleString('en-US');
/** Parse a comma-formatted string back to number */
const parseInput = (v: string) => parseFloat(v.replace(/[^-\d.]/g, '')) || 0;

const CASE_LABELS: Record<string, string> = {
  'all-positive': 'All-Positive — full upside captured',
  'all-negative': 'All-Negative — no option value',
  'straddle-a-positive': 'Straddle (most-likely > 0) — partial upside',
  'straddle-a-negative': 'Straddle (most-likely ≤ 0) — right-tail upside only',
};

export function FuzzyPayoffCalculator() {
  const [pessimistic, setPessimistic] = useState(-2_000_000);
  const [mostLikely, setMostLikely] = useState(5_000_000);
  const [optimistic, setOptimistic] = useState(15_000_000);
  const [copied, setCopied] = useState(false);

  const result = useMemo(() => {
    if (optimistic <= pessimistic || mostLikely < pessimistic || mostLikely > optimistic) return null;
    return calculateFuzzyPayoff({ npvPessimistic: pessimistic, npvMostLikely: mostLikely, npvOptimistic: optimistic });
  }, [pessimistic, mostLikely, optimistic]);

  const handleCopy = () => {
    if (!result) return;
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

  const isInvalid = optimistic <= pessimistic || mostLikely < pessimistic || mostLikely > optimistic;

  return (
    <div className="space-y-6">
      {/* Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="fpom-pess">Pessimistic NPV ($)</Label>
          <Input
            id="fpom-pess"
            type="text"
            inputMode="numeric"
            value={fmtInput(pessimistic)}
            onChange={(e) => setPessimistic(parseInput(e.target.value))}
            className="tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fpom-ml">Most-Likely NPV ($)</Label>
          <Input
            id="fpom-ml"
            type="text"
            inputMode="numeric"
            value={fmtInput(mostLikely)}
            onChange={(e) => setMostLikely(parseInput(e.target.value))}
            className="tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fpom-opt">Optimistic NPV ($)</Label>
          <Input
            id="fpom-opt"
            type="text"
            inputMode="numeric"
            value={fmtInput(optimistic)}
            onChange={(e) => setOptimistic(parseInput(e.target.value))}
            className="tabular-nums"
          />
        </div>
      </div>

      {isInvalid && (
        <p className="text-sm text-destructive">
          Pessimistic ≤ most-likely ≤ optimistic required.
        </p>
      )}

      {/* Triangle visualization */}
      {result && (
        <FuzzyTriangleChart
          pessimistic={pessimistic}
          mostLikely={mostLikely}
          optimistic={optimistic}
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
