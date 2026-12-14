'use client';

import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import { calculateProductivityIndex } from '@/modules/financials/model';
import { Copy, Check } from 'lucide-react';

// 700 in light and 400 in dark pass 4.5:1 as text on the card (C-12); the 600s did not.
const POOR = 'text-red-700 dark:text-red-400';
const FAIR = 'text-amber-700 dark:text-amber-400';
const GOOD = 'text-green-700 dark:text-green-400';

export function ProductivityIndexCalculator() {
  const [ecv, setEcv] = useState(2000000);
  const [resourcesRemaining, setResourcesRemaining] = useState(500000);
  const [copied, setCopied] = useState(false);

  const pi = calculateProductivityIndex(ecv, resourcesRemaining);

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
    const text = `ECV: ${formatCurrencyShort(ecv)}, Resources Remaining: ${formatCurrencyShort(resourcesRemaining)}, PI: ${pi?.toFixed(1)}x`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
        {/* ECV Input */}
        <div className="space-y-2">
          <Label htmlFor="ecv" className="text-sm font-medium text-slate-900 dark:text-slate-50">
            Expected Commercial Value (ECV)
          </Label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-500">$</span>
            <Input
              id="ecv"
              type="number"
              value={ecv}
              onChange={(e) => setEcv(Number(e.target.value))}
              className="flex-1"
            />
          </div>
        </div>

        {/* Resources Remaining Input */}
        <div className="space-y-2">
          <Label
            htmlFor="resources"
            className="text-sm font-medium text-slate-900 dark:text-slate-50"
          >
            Resources Remaining
          </Label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-500">$</span>
            <Input
              id="resources"
              type="number"
              value={resourcesRemaining}
              onChange={(e) => setResourcesRemaining(Number(e.target.value))}
              className="flex-1"
            />
          </div>
        </div>
      </div>

      {/* Formula Display */}
      <div className="rounded-md bg-slate-50 p-3 dark:bg-slate-900">
        <p className="text-xs font-mono text-slate-600 dark:text-slate-400">
          PI = ECV ÷ Resources Remaining
        </p>
      </div>

      {/* Result */}
      {pi !== null && (
        <div className="space-y-2">
          <div className={`text-3xl font-bold ${getColor(pi)}`}>
            {pi.toFixed(1)}x
          </div>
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
        </div>
      )}

      <Button
        onClick={handleCopy}
        variant="outline"
        size="sm"
        className="w-full"
      >
        {copied ? (
          <>
            <Check className="h-4 w-4 mr-2" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-4 w-4 mr-2" />
            Copy Values
          </>
        )}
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
