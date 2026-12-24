'use client';

import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { NO_VALUE, formatCurrencyShort, formatDate, formatPercent, todayIso } from '@/shared/lib/format-utils';
import { ecvSensitivity } from '@/modules/financials/model';
import { daysBetween, ecvGate, type PrismProject } from '@/modules/projects/model';

const DAYS_PER_YEAR = 365.25;

function Row({ term, value, children }: { term: string; value: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b py-3 first:pt-0 last:border-b-0 last:pb-0">
      <dt className="text-sm font-medium">{term}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
      <dd className="col-span-2 text-xs text-muted-foreground">{children}</dd>
    </div>
  );
}

/** How far the estimates behind the ECV can move before it is $0, and what waiting costs (`ecvSensitivity`). */
export function EcvSensitivity({ project }: { project: Pick<PrismProject, 'financials' | 'gateNumber' | 'stage' | 'targetLaunchDate' | 'actualLaunchDate'> }) {
  const { financials, targetLaunchDate, actualLaunchDate } = project;
  const { ecv } = financials;
  const sensitivity = ecvSensitivity(financials, ecvGate(project));
  if (sensitivity === null || ecv === null) return null;
  const { breakEvenPc, breakEvenPayoff, ecvAfterYearsWait } = sensitivity;

  const noBreakEven = (input: string) => (ecv < 0 ? `Below $0 at any ${input}` : `The same at any ${input}`);
  const afterAYear = ecvAfterYearsWait(1);
  const daysToLaunch = targetLaunchDate === undefined || actualLaunchDate !== undefined ? 0 : daysBetween(todayIso(), targetLaunchDate);
  const fromToday = daysToLaunch > 0 ? ecvAfterYearsWait(daysToLaunch / DAYS_PER_YEAR) : null;

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="What It Rests On" className="mb-0" />
      </CardHeader>
      <CardContent>
        <dl>
          <Row term="Break-even Pc" value={breakEvenPc === null ? NO_VALUE : formatPercent(breakEvenPc * 100)}>
            {breakEvenPc === null
              ? noBreakEven('Pc')
              : `The ECV is $0 there. Pc is ${formatPercent(financials.probabilityCommercialSuccess * 100)} now.`}
          </Row>
          <Row term="Break-even payoff" value={breakEvenPayoff === null ? NO_VALUE : formatCurrencyShort(breakEvenPayoff)}>
            {breakEvenPayoff === null ? noBreakEven('payoff') : `The ECV is $0 there. The payoff is ${formatCurrencyShort(financials.pv)} now.`}
          </Row>
          {afterAYear !== null && (
            <Row term="ECV if launch waits a year" value={formatCurrencyShort(afterAYear)}>
              {formatCurrencyShort(ecv)} without the wait
            </Row>
          )}
          {fromToday !== null && targetLaunchDate !== undefined && (
            <Row term={`ECV with a ${formatDate(targetLaunchDate)} launch`} value={formatCurrencyShort(fromToday)}>
              Payoff and launch cost discounted from that date. The ECV values them at launch and leaves out the wait.
            </Row>
          )}
        </dl>
      </CardContent>
    </Card>
  );
}
