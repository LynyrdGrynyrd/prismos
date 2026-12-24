'use client';

import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';
import { calculateProductivityIndex, piBand, type PiBand } from '@/modules/financials/model';
import { STATUS_TONE, type StatusTone } from '@/shared/components/status-tone';
import { TermText } from '@/shared/components/Term';
import { Copy } from 'lucide-react';
import { copyValues } from './copy-values';
import { CalculatorField, positiveAmountError } from './CalculatorField';

/** Each band (piBand, a PrismOS convention) as a word, a tone and its range, in scale order. */
const BANDS: { band: PiBand; label: string; tone: StatusTone; range: string }[] = [
  { band: 'poor', label: 'Poor', tone: 'danger', range: '< 0.5x' },
  { band: 'fair', label: 'Fair', tone: 'warning', range: '0.5 – 1.0x' },
  { band: 'good', label: 'Good', tone: 'success', range: '1.0 – 3.0x' },
  { band: 'best-in-class', label: 'Best-in-class', tone: 'success', range: '> 3.0x' },
];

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

  const rated = pi === null ? null : BANDS.find(({ band }) => band === piBand(pi))!;
  const ratedTone = rated === null ? null : STATUS_TONE[rated.tone];

  const handleCopy = () => {
    const amount = (n: number) => (isNaN(n) ? NO_VALUE : formatCurrencyShort(n));
    const text = `ECV: ${amount(ecv)}, Resources Remaining: ${amount(resourcesRemaining)}, PI: ${pi === null ? NO_VALUE : `${pi.toFixed(1)}x`}`;
    void copyValues(text);
  };

  return (
    // Laid out as the other calculators: no card of its own, title or tagline inside the section's card (C-27).
    <div className="space-y-6">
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
      <div className="rounded-md bg-muted p-3">
        <p className="text-xs font-mono text-muted-foreground">
          <TermText>PI = ECV ÷ Resources Remaining</TermText>
        </p>
      </div>

      {/* Result */}
      <div className="space-y-2">
        {/* Announced as it changes with an input (C-32). */}
        <output aria-live="polite" className={`block text-3xl font-bold ${ratedTone?.text ?? 'text-muted-foreground'}`}>
          {pi === null ? NO_VALUE : `${pi.toFixed(1)}x`}
        </output>
        {rated !== null && ratedTone !== null && (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Rating</p>
              <p className={`flex items-center gap-1 text-sm font-semibold ${ratedTone.text}`}>
                <ratedTone.Icon className="h-4 w-4" aria-hidden="true" />
                {rated.label}
              </p>
            </div>
            <div className="text-right text-xs text-muted-foreground">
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
      <div className="space-y-2 border-t pt-4">
        <p id="pi-scale" className="text-xs font-semibold text-muted-foreground">
          Rating scale (PrismOS convention)
        </p>
        <ul aria-labelledby="pi-scale" className="space-y-1 text-xs text-muted-foreground">
          {BANDS.map(({ band, label, tone, range }) => {
            const { Icon, text } = STATUS_TONE[tone];
            return (
              <li key={band} className="flex items-center gap-1.5">
                <Icon className={`h-3.5 w-3.5 ${text}`} aria-hidden="true" />
                {label}: {range}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
