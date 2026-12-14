'use client';

import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';
import { calculateProductivityIndex } from '@/modules/financials/model';
import { Copy } from 'lucide-react';
import { copyValues } from './copy-values';
import { CalculatorField, positiveAmountError } from './CalculatorField';

// 700 in light and 400 in dark pass 4.5:1 as text on the card (C-12); the 600s did not.
const POOR = 'text-red-700 dark:text-red-400';
const FAIR = 'text-amber-700 dark:text-amber-400';
const GOOD = 'text-green-700 dark:text-green-400';

export function ProductivityIndexCalculator() {
  const [ecvText, setEcvText] = useState('2000000');
  const [resourcesText, setResourcesText] = useState('500000');
  const ecv = parseFloat(ecvText);
  const resourcesRemaining = parseFloat(resourcesText);

  // ECV may be negative; the investment still to be made must be above $0 to divide by (C-13).
  const resourcesError = positiveAmountError(resourcesText);
  const pi = resourcesError !== null || isNaN(ecv) || isNaN(resourcesRemaining)
    ? null
    : calculateProductivityIndex(ecv, resourcesRemaining);

  const getLabel = (ratio: number | null): string => {
    if (ratio === null) return 'Invalid';
    if (ratio < 0.5) return 'Poor';
    if (ratio < 1) return 'Fair';
    if (ratio <= 3) return 'Good';
    return 'Best-in-class';
  };

  const getColor = (ratio: number | null): string => {
    if (ratio === null) return 'text-muted-foreground';
    if (ratio < 0.5) return POOR;
    if (ratio < 1) return FAIR;
    return GOOD;
  };

  const handleCopy = () => {
    const amount = (n: number) => (isNaN(n) ? NO_VALUE : formatCurrencyShort(n));
    const text = `ECV: ${amount(ecv)}, Resources Remaining: ${amount(resourcesRemaining)}, PI: ${pi === null ? NO_VALUE : `${pi.toFixed(1)}x`}`;
    void copyValues(text);
  };

  return (
    <div className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-950">
      <div>
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
          Productivity Index Calculator
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          PI ranks projects by expected value per dollar of remaining investment.
        </p>
      </div>

      <div className="space-y-4">
        <CalculatorField
          id="ecv"
          label="Expected Commercial Value (ECV)"
          value={ecvText}
          onChange={setEcvText}
          error={null}
          money
        />
        <CalculatorField
          id="resources"
          label="Resources Remaining"
          value={resourcesText}
          onChange={setResourcesText}
          error={resourcesError}
          money
          min={0}
        />
      </div>

      {/* Formula Display */}
      <div className="rounded-md bg-slate-50 p-3 dark:bg-slate-900">
        <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
          PI = ECV ÷ Resources Remaining
        </p>
      </div>

      {/* Result */}
      <div className="space-y-2">
        {/* Announced as it changes with an input (C-32). */}
        <output aria-live="polite" className={`block text-3xl font-bold ${getColor(pi)}`}>
          {pi === null ? NO_VALUE : `${pi.toFixed(1)}x`}
        </output>
        {pi !== null && (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-600 dark:text-slate-400">Rating</p>
              <p className={`text-sm font-semibold ${getColor(pi)}`}>
                {getLabel(pi)}
              </p>
            </div>
            <div className="text-right text-xs text-slate-600 dark:text-slate-400">
              <p>ECV: {formatCurrencyShort(ecv)}</p>
              <p>Resources: {formatCurrencyShort(resourcesRemaining)}</p>
            </div>
          </div>
        )}
      </div>

      <Button
        onClick={handleCopy}
        variant="outline"
        size="sm"
        className="w-full print:hidden"
      >
        <Copy className="h-4 w-4 mr-2" aria-hidden="true" />
        Copy Values
      </Button>

      {/* Legend */}
      <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
          Rating Scale
        </p>
        <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
          <li>
            <span className={POOR}>●</span> Poor: &lt; 0.5x
          </li>
          <li>
            <span className={FAIR}>●</span> Fair: 0.5 – 1.0x
          </li>
          <li>
            <span className={GOOD}>●</span> Good: 1.0 – 3.0x
          </li>
          <li>
            <span className={GOOD}>●</span> Best-in-class: &gt; 3.0x
          </li>
        </ul>
      </div>
    </div>
  );
}
