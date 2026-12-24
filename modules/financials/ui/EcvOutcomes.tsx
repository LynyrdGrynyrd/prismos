'use client';

import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { ChartFrame } from '@/shared/components/ChartFrame';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatCurrency, formatCurrencyShort, formatPercent } from '@/shared/lib/format-utils';
import { chanceOfGain, chanceOfLoss, ecvOutcomes, formatChance, type EcvOutcome, type ProjectFinancials } from '@/modules/financials/model';

const ENDING: Record<EcvOutcome['ending'], string> = {
  feasibility: 'Feasibility fails',
  development: 'Development fails',
  testing: 'Testing fails',
  market: 'Fails in the market',
  success: 'Succeeds in the market',
};

/** The finding: how likely a loss is and how large it can get. */
function titleOf(outcomes: readonly EcvOutcome[]): string {
  const loss = chanceOfLoss(outcomes);
  return loss === null ? `${formatChance(chanceOfGain(outcomes))} Chance of a Gain, No Loss` : `${loss.text} Chance of a Loss, Up to ${formatCurrencyShort(loss.most)}`;
}

/** Each way the project can end, with its chance as a bar and its value from today (`ecvOutcomes`). */
export function EcvOutcomes({ financials, gate }: { financials: ProjectFinancials; gate: number }) {
  const outcomes = ecvOutcomes(financials, gate);
  if (outcomes === null || financials.ecv === null) return null;
  // An ending with no chance cannot happen: a stage whose probability is 100% does not fail.
  const possible = outcomes.filter(({ probability }) => probability > 0);
  const title = titleOf(outcomes);

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="What Can Happen" className="mb-0" />
      </CardHeader>
      <CardContent>
        <ChartFrame
          title={title}
          subtitle="Chance of each ending, and what it is worth from today"
          notes={`Weighted by chance, the endings average to the ECV of ${formatCurrency(financials.ecv)}.`}
          table={{
            columns: [{ label: 'Ending' }, { label: 'Chance', numeric: true }, { label: 'Value', numeric: true }],
            rows: possible.map(({ ending, probability, value }) => [ENDING[ending], formatPercent(probability * 100), formatCurrency(value)]),
          }}
        >
          <ul aria-label={title} className="flex flex-col gap-3">
            {possible.map(({ ending, probability, value }) => (
              <li key={ending} className="grid grid-cols-[minmax(0,1fr)_3.5rem_4rem] items-baseline gap-x-3 gap-y-1 text-sm">
                <span>{ENDING[ending]}</span>
                <span className="text-right tabular-nums text-muted-foreground">{formatPercent(probability * 100)}</span>
                <span className="text-right font-semibold tabular-nums">{formatCurrencyShort(value)}</span>
                {/* The track is 100%, so a bar's length reads as its chance. */}
                <span aria-hidden="true" className="col-span-3 h-2 rounded-sm bg-muted [print-color-adjust:exact]">
                  <span
                    className="block h-full rounded-sm [print-color-adjust:exact]"
                    style={{ width: `${probability * 100}%`, background: value < 0 ? 'var(--viz-emphasis)' : 'var(--viz-context)' }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </ChartFrame>
      </CardContent>
    </Card>
  );
}
