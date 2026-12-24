'use client';

import type { ReactNode } from 'react';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { NO_VALUE, formatCurrency, formatCurrencyShort } from '@/shared/lib/format-utils';
import { chanceOfGain, ecvOutcomes, formatChance } from '@/modules/financials/model';
import { EVEN_PROBABILITIES, ecvGate, noEcvReason, type PrismProject } from '@/modules/projects/model';

type EcvProject = Pick<PrismProject, 'financials' | 'gateNumber' | 'stage' | 'trackType'>;

/** Stands where an ECV or something built on it would show, and says why there is none (`noEcvReason`). */
export function NoEcv({ reason }: { reason: string }) {
  const { Icon, text } = STATUS_TONE.neutral;
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-6">
        <Icon className={`h-6 w-6 shrink-0 ${text}`} aria-hidden="true" />
        <p className="font-semibold">{reason}</p>
      </CardContent>
    </Card>
  );
}

function Figure({ term, value, children }: { term: string; value: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{term}</dt>
      <dd className="mt-1 text-xl font-bold tabular-nums">{value}</dd>
      <dd className="text-xs text-muted-foreground">{children}</dd>
    </div>
  );
}

/** Whether the four chances are the ones a new project starts with and nobody has entered any. */
function chancesUntouched({ financials }: EcvProject): boolean {
  return (
    financials.probabilitiesSetAt === undefined &&
    Object.entries(EVEN_PROBABILITIES).every(([key, even]) => financials[key as keyof typeof EVEN_PROBABILITIES] === even)
  );
}

/**
 * What the project is worth, in words: the ECV (an average), the chance that it ends in a gain, and
 * the PI with what it divides by.
 *
 * @see Cooper, R.G. (2023). "Expected Commercial Value for New-Product Project Valuation When High Uncertainty Exists." IEEE Engineering Management Review, 51(2), 75–87, Appendix B.
 */
export function EcvDashboard({ project }: { project: EcvProject }) {
  const { financials } = project;
  const gate = ecvGate(project);
  const reason = noEcvReason(project);
  const outcomes = reason === null ? ecvOutcomes(financials, gate) : null;
  const { ecv, productivityIndex, resourcesRemaining, resourcesRemainingUnit } = financials;
  const inDays = resourcesRemainingUnit === 'person-days';
  const divisor = inDays ? `${resourcesRemaining.toLocaleString()} person-days` : formatCurrency(resourcesRemaining);

  return (
    <Card>
      <CardHeader>
        <SectionHeader title="Expected Commercial Value (ECV)" className="mb-0" />
      </CardHeader>
      <CardContent className="@container flex flex-col gap-5">
        {ecv === null || outcomes === null ? (
          <p className="flex items-center gap-2 text-2xl font-bold text-muted-foreground">
            <STATUS_TONE.neutral.Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
            {reason ?? NO_VALUE}
          </p>
        ) : (
          <>
            <p className={`text-2xl font-bold leading-tight @lg:text-3xl ${ecv < 0 ? STATUS_TONE.danger.text : ''}`}>
              {ecv < 0 && <STATUS_TONE.danger.Icon className="mr-2 inline h-6 w-6 align-[-0.15em]" aria-hidden="true" />}
              {formatCurrencyShort(ecv)} on average. {formatChance(chanceOfGain(outcomes))} chance of a gain.
            </p>
            <dl className="grid gap-4 @sm:grid-cols-2">
              <Figure term="ECV" value={formatCurrency(ecv)}>Gate {gate} formula</Figure>
              <Figure term="Productivity index (PI)" value={productivityIndex === undefined ? NO_VALUE : productivityIndex.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}>
                {resourcesRemaining === 0 ? (inDays ? 'Needs the person-days still ahead' : 'Nothing left to spend') : `ECV ÷ ${divisor} still ahead`}
              </Figure>
            </dl>
            {chancesUntouched(project) && (
              <p className={`flex items-start gap-2 text-sm font-medium ${STATUS_TONE.warning.text}`}>
                <STATUS_TONE.warning.Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                The chances of success are still the 50% a new project starts with.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
