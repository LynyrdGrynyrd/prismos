'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { calculateEcvStandard } from '@/modules/financials/model';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';

export function EcvStandardCalculator() {
  const [pts, setPts] = useState('0.5');
  const [pv, setPv] = useState('5000000');
  const [devCost, setDevCost] = useState('800000');
  const [commCost, setCommCost] = useState('300000');

  const ecv = useMemo(() => {
    const parsedPts = parseFloat(pts);
    const parsedPv = parseFloat(pv);
    const parsedDev = parseFloat(devCost);
    const parsedComm = parseFloat(commCost);
    if (
      isNaN(parsedPts) || isNaN(parsedPv) ||
      isNaN(parsedDev) || isNaN(parsedComm)
    ) return null;
    return calculateEcvStandard(parsedPts, parsedPv, parsedDev, parsedComm);
  }, [pts, pv, devCost, commCost]);

  function handleCopy() {
    const text = [
      `Pts (probability): ${pts}`,
      `PV (present value): $${pv}`,
      `D (development cost): $${devCost}`,
      `C (commercialization cost): $${commCost}`,
      `ECV: ${ecv !== null ? formatCurrencyShort(ecv) : 'N/A'}`,
    ].join('\n');
    void navigator.clipboard.writeText(text);
  }

  const isPositive = ecv !== null && ecv >= 0;

  return (
    <div className="space-y-6">
      {/* Formula display */}
      <div className="rounded-md bg-muted px-4 py-3 text-sm font-mono text-muted-foreground">
        ECV = Pts &times; PV &minus; (D + C)
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="ecv-pts">Pts — Probability of Success (0–1)</Label>
          <Input
            id="ecv-pts"
            type="number"
            min="0"
            max="1"
            step="0.01"
            value={pts}
            onChange={e => setPts(e.target.value)}
            placeholder="0.5"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ecv-pv">PV — Present Value</Label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground text-sm">
              $
            </span>
            <Input
              id="ecv-pv"
              type="number"
              min="0"
              step="1000"
              value={pv}
              onChange={e => setPv(e.target.value)}
              className="pl-6"
              placeholder="5000000"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ecv-dev">D — Development Cost</Label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground text-sm">
              $
            </span>
            <Input
              id="ecv-dev"
              type="number"
              min="0"
              step="1000"
              value={devCost}
              onChange={e => setDevCost(e.target.value)}
              className="pl-6"
              placeholder="800000"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ecv-comm">C — Commercialization Cost</Label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground text-sm">
              $
            </span>
            <Input
              id="ecv-comm"
              type="number"
              min="0"
              step="1000"
              value={commCost}
              onChange={e => setCommCost(e.target.value)}
              className="pl-6"
              placeholder="300000"
            />
          </div>
        </div>
      </div>

      {/* Result */}
      <div className="flex items-center justify-between rounded-lg border px-5 py-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Expected Commercial Value
          </p>
          <p
            className={`mt-1 text-3xl font-bold tabular-nums ${
              ecv === null
                ? 'text-muted-foreground'
                : isPositive
                ? 'text-green-600 dark:text-green-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {ecv === null ? NO_VALUE : formatCurrencyShort(ecv)}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleCopy}>
          Copy Values
        </Button>
      </div>
    </div>
  );
}
