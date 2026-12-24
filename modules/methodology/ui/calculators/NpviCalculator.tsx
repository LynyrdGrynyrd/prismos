'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { formatPercent, NO_VALUE } from '@/shared/lib/format-utils';
import { NPVI_TYPICAL } from '@/modules/portfolio/model';
import { TermText } from '@/shared/components/Term';
import { copyValues } from './copy-values';
import { amountError, CalculatorField, positiveAmountError, typedNumber } from './CalculatorField';

const OVER_SALES_ERROR = 'Enter no more than total annual sales.';

const TYPICAL = `${NPVI_TYPICAL.low * 100}–${NPVI_TYPICAL.high * 100}%`;

export function NpviCalculator() {
  const [totalSales, setTotalSales] = useState('50000000');
  const [newProductRevenue, setNewProductRevenue] = useState('15000000');
  const [lookbackYears, setLookbackYears] = useState(5);

  // Sales above $0 to divide by, and new-product revenue a part of them: at most 100%.
  const salesError = positiveAmountError(totalSales);
  const revenueError =
    amountError(newProductRevenue) ??
    (typedNumber(newProductRevenue) > typedNumber(totalSales) ? OVER_SALES_ERROR : null);

  const npvi = useMemo(() => {
    const sales = typedNumber(totalSales);
    const revenue = typedNumber(newProductRevenue);
    if (salesError !== null || revenueError !== null || isNaN(sales) || isNaN(revenue)) return null;
    return (revenue / sales);
  }, [salesError, revenueError, totalSales, newProductRevenue]);

  function handleCopy() {
    const text = [
      `Total Annual Sales: $${totalSales}`,
      `Revenue from New Products (${lookbackYears}y): $${newProductRevenue}`,
      `NPVI: ${npvi !== null ? formatPercent(npvi * 100) : NO_VALUE}`,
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
          {/* Toggle buttons in a named group: the selected period is pressed, not only filled. */}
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
            {/* Announced as it changes with an input. */}
            <output aria-live="polite" className="mt-1 block text-3xl font-bold tabular-nums text-info">
              {npvi !== null ? formatPercent(npvi * 100) : NO_VALUE}
            </output>
          </div>
          <Button variant="outline" size="sm" className="print:hidden" onClick={handleCopy}>
            Copy Values
          </Button>
        </div>

        {/* The range is for a five-year window. */}
        {lookbackYears === NPVI_TYPICAL.years && (
          <p className="text-sm text-muted-foreground">
            Typical: <span className="font-medium text-foreground">{TYPICAL}</span> (Cooper and colleagues, 2024)
          </p>
        )}
      </div>
    </div>
  );
}
