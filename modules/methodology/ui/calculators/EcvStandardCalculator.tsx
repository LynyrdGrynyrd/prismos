'use client';

import { useMemo, useState } from 'react';
import { calculateEcvStandard } from '@/modules/financials/model';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';
import { TermText } from '@/shared/components/Term';
import { EcvResult } from './EcvResult';
import { copyValues } from './copy-values';
import { amountError, CalculatorField, probabilityError, typedNumber } from './CalculatorField';

export function EcvStandardCalculator() {
  // Typed as a percent, as on the project's Financials tab.
  const [pts, setPts] = useState('50');
  const [pv, setPv] = useState('5000000');
  const [devCost, setDevCost] = useState('800000');
  const [commCost, setCommCost] = useState('300000');

  const errors = {
    pts: probabilityError(pts),
    pv: amountError(pv),
    devCost: amountError(devCost),
    commCost: amountError(commCost),
  };
  const invalid = Object.values(errors).some((error) => error !== null);

  const ecv = useMemo(() => {
    const parsedPts = typedNumber(pts) / 100;
    const parsedPv = typedNumber(pv);
    const parsedDev = typedNumber(devCost);
    const parsedComm = typedNumber(commCost);
    if (
      invalid ||
      isNaN(parsedPts) || isNaN(parsedPv) ||
      isNaN(parsedDev) || isNaN(parsedComm)
    ) return null;
    return calculateEcvStandard(parsedPts, parsedPv, parsedDev, parsedComm);
  }, [invalid, pts, pv, devCost, commCost]);

  function handleCopy() {
    const text = [
      `Pts (overall probability of success): ${pts}%`,
      `PV (present value): $${pv}`,
      `D (development cost): $${devCost}`,
      `C (commercialization cost): $${commCost}`,
      `ECV: ${ecv !== null ? formatCurrencyShort(ecv) : NO_VALUE}`,
    ].join('\n');
    void copyValues(text);
  }

  return (
    <div className="space-y-6">
      {/* Formula display */}
      <div className="rounded-md bg-muted px-4 py-3 text-sm font-mono text-muted-foreground">
        <TermText>ECV = Pts × PV − (D + C)</TermText>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CalculatorField
          id="ecv-pts"
          label="Pts — Overall Probability of Success (%)"
          value={pts}
          onChange={setPts}
          error={errors.pts}
          min={0}
          max={100}
          step={0.1}
          placeholder="50"
        />
        <CalculatorField
          id="ecv-pv"
          label="PV — Present Value"
          value={pv}
          onChange={setPv}
          error={errors.pv}
          money
          min={0}
          step={1000}
          placeholder="5000000"
        />
        <CalculatorField
          id="ecv-dev"
          label="D — Development Cost"
          value={devCost}
          onChange={setDevCost}
          error={errors.devCost}
          money
          min={0}
          step={1000}
          placeholder="800000"
        />
        <CalculatorField
          id="ecv-comm"
          label="C — Commercialization Cost"
          value={commCost}
          onChange={setCommCost}
          error={errors.commCost}
          money
          min={0}
          step={1000}
          placeholder="300000"
        />
      </div>

      <EcvResult label="Expected Commercial Value" ecv={ecv} onCopy={handleCopy} />
    </div>
  );
}
