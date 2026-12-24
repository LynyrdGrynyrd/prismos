'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { formatPercent, NO_VALUE } from '@/shared/lib/format-utils';
import { npviBand, NPVI_AVERAGE_LOW, NPVI_BENCHMARK_HIGH, NPVI_BENCHMARK_LOW, type NpviBand } from '@/modules/portfolio/model';
import { AlertTriangle, CheckCircle, XCircle, type LucideIcon } from 'lucide-react';
import { TermText } from '@/shared/components/Term';
import { copyValues } from './copy-values';
import { amountError, CalculatorField, positiveAmountError } from './CalculatorField';

const OVER_SALES_ERROR = 'Enter no more than total annual sales.';

const BAND: Record<NpviBand, { label: string; color: string; Icon: LucideIcon }> = {
  'best-in-class': { label: 'Best-in-class', color: 'bg-success/10 text-success', Icon: CheckCircle },
  average: { label: 'Average', color: 'bg-warning/10 text-warning', Icon: AlertTriangle },
  'under-performing': { label: 'Under-performing', color: 'bg-destructive/10 text-destructive', Icon: XCircle },
};

const pct = (share: number) => Math.round(share * 100);

export function NpviCalculator() {
  const [totalSales, setTotalSales] = useState('50000000');
  const [newProductRevenue, setNewProductRevenue] = useState('15000000');
  const [lookbackYears, setLookbackYears] = useState(5);

  // Sales above $0 to divide by, and new-product revenue a part of them: at most 100% (C-13).
  const salesError = positiveAmountError(totalSales);
  const revenueError =
    amountError(newProductRevenue) ??
    (parseFloat(newProductRevenue) > parseFloat(totalSales) ? OVER_SALES_ERROR : null);

  const npvi = useMemo(() => {
    const sales = parseFloat(totalSales);
    const revenue = parseFloat(newProductRevenue);
    if (salesError !== null || revenueError !== null || isNaN(sales) || isNaN(revenue)) return null;
    return (revenue / sales);
  }, [salesError, revenueError, totalSales, newProductRevenue]);

  // Banded on the percent shown, as formatPercent prints it: 24.96% shows 25.0% and is best-in-class,
  // 24.95% shows 24.9% and is average.
  const benchmarkLevel = npvi === null ? null : BAND[npviBand(Number((npvi * 100).toFixed(1)))];

  function handleCopy() {
    const text = [
      `Total Annual Sales: $${totalSales}`,
      `Revenue from New Products (${lookbackYears}y): $${newProductRevenue}`,
      `NPVI: ${npvi !== null ? formatPercent(npvi * 100) : NO_VALUE}`,
      `Benchmark: ${benchmarkLevel?.label ?? NO_VALUE}`,
    ].join('\n');
    void copyValues(text);
  }

  return (
    <div className="space-y-6">
      {/* Formula display */}
      <div className="rounded-md bg-muted px-4 py-3 text-sm font-mono text-muted-foreground">
        <TermText>NPVI = Revenue from New Products / Total Annual Sales × 100</TermText>
      </div>

      {/* Inputs */}
      <div className="space-y-4">
        <CalculatorField
          id="npvi-total-sales"
          label="Total Annual Sales"
          value={totalSales}
          onChange={setTotalSales}
          error={salesError}
          money
          min={0}
          step={1000000}
          placeholder="50000000"
        />

        <CalculatorField
          id="npvi-new-product"
          label={`Revenue from New Products (${lookbackYears}-Year Lookback)`}
          value={newProductRevenue}
          onChange={setNewProductRevenue}
          error={revenueError}
          money
          min={0}
          step={1000000}
          placeholder="15000000"
        />

        <div className="space-y-2.5">
          <p id="npvi-lookback-label" className="text-sm font-medium leading-none">Lookback Period</p>
          {/* Toggle buttons in a named group: the selected period is pressed, not only filled (C-14). */}
          <div role="group" aria-labelledby="npvi-lookback-label" className="flex gap-2">
            {[3, 5, 10].map(years => (
              <Button
                key={years}
                variant={lookbackYears === years ? 'default' : 'outline'}
                size="sm"
                aria-pressed={lookbackYears === years}
                onClick={() => setLookbackYears(years)}
              >
                {years} years
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Result */}
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border px-5 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              New Product Vitality Index
            </p>
            {/* Announced as it changes with an input (C-32). */}
            <output aria-live="polite" className="mt-1 block text-3xl font-bold tabular-nums text-info">
              {npvi !== null ? formatPercent(npvi * 100) : NO_VALUE}
            </output>
          </div>
          <Button variant="outline" size="sm" className="print:hidden" onClick={handleCopy}>
            Copy Values
          </Button>
        </div>

        {/* Benchmark Badge */}
        {benchmarkLevel && (
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Performance Benchmark
            </p>
            <Badge className={`${benchmarkLevel.color} flex w-fit gap-2 px-3 py-1.5`}>
              <benchmarkLevel.Icon className="h-3 w-3" aria-hidden="true" />
              {benchmarkLevel.label}
            </Badge>
          </div>
        )}

        {/* Benchmark Reference */}
        <div className="rounded-md bg-muted px-4 py-3 text-xs">
          <p className="font-medium text-foreground mb-2">Industry Benchmarks (Cooper, 2024):</p>
          <ul className="space-y-1 text-muted-foreground">
            <li>• <strong>Best-in-class:</strong> {pct(NPVI_BENCHMARK_LOW)}–{pct(NPVI_BENCHMARK_HIGH)}%</li>
            <li>• <strong>Average:</strong> {pct(NPVI_AVERAGE_LOW)}–{pct(NPVI_BENCHMARK_LOW)}%</li>
            <li>• <strong>Under-performing:</strong> &lt;{pct(NPVI_AVERAGE_LOW)}%</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
