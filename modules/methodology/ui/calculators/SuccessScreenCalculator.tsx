'use client';

import { useState } from 'react';
import { NO_VALUE, formatPercent } from '@/shared/lib/format-utils';
import {
  SUCCESS_SCREEN_1992,
  SUCCESS_SCREEN_DISCLAIMER,
  percentileToZ,
  screenProbability,
  screenScore,
  type SuccessScreenFactorKey,
} from '@/modules/strategy/model';
import { CalculatorField } from './CalculatorField';

const PERCENTILE_ERROR = 'Enter a percentile from 1 to 99.';

/** A percentile typed outside 1-99, or null. An empty field has no error: the result shows NO_VALUE. */
function percentileError(text: string): string | null {
  const n = parseFloat(text);
  return n < 1 || n > 99 ? PERCENTILE_ERROR : null;
}

/** A probability as a whole percent. A regression gives neither 0 nor 100%, so one that rounds there shows as <1% or >99%. */
function probabilityText(probability: number): string {
  const percent = probability * 100;
  if (percent >= 99.5) return '>99%';
  if (percent < 0.5) return '<1%';
  return formatPercent(percent, 0);
}

/** Success Screen (Cooper 1992): nine factor percentiles, then the product score and its probability. */
export function SuccessScreenCalculator() {
  const [percentiles, setPercentiles] = useState<Partial<Record<SuccessScreenFactorKey, string>>>({});
  const textOf = (key: SuccessScreenFactorKey) => percentiles[key] ?? '';

  // No result until every factor has a valid percentile, as no PRISM total shows before 7 of 7.
  const complete = SUCCESS_SCREEN_1992.factors.every(
    ({ key }) => textOf(key).trim() !== '' && Number.isFinite(parseFloat(textOf(key))) && percentileError(textOf(key)) === null,
  );
  const score = complete ? screenScore(SUCCESS_SCREEN_1992, (key) => percentileToZ(parseFloat(textOf(key)))) : null;

  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-3 text-sm font-medium">Percentile among new-product projects</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {SUCCESS_SCREEN_1992.factors.map(({ key, name }) => (
            <CalculatorField
              key={key}
              id={`success-screen-${key}`}
              label={name}
              value={textOf(key)}
              onChange={(text) => setPercentiles({ ...percentiles, [key]: text })}
              error={percentileError(textOf(key))}
              min={1}
              max={99}
              step={1}
            />
          ))}
        </div>
      </fieldset>

      <div role="group" aria-label="Result" className="flex flex-col gap-2">
        <dl aria-live="polite" className="grid grid-cols-2 gap-2 text-sm sm:w-80">
          <dt>Product score</dt>
          <dd className="font-semibold tabular-nums">{score === null ? NO_VALUE : (Math.round(score * 100) / 100 || 0).toFixed(2)}</dd>
          <dt>Success probability</dt>
          <dd className="font-semibold tabular-nums">{score === null ? NO_VALUE : probabilityText(screenProbability(score))}</dd>
        </dl>
        <p className="text-xs text-muted-foreground">{SUCCESS_SCREEN_DISCLAIMER}</p>
      </div>
    </div>
  );
}
