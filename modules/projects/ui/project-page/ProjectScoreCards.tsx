'use client';

import { useId } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { formatCurrencyShort, formatSigned, NO_VALUE } from '@/shared/lib/format-utils';
import { chanceOfGain, ecvOutcomes, formatChance } from '@/modules/financials/model';
import {
  calculateAiJury,
  PS_DISCLAIMER,
  PS_PRISM_LABEL,
  formatPs,
  rankCriteriaByImpact,
  type CriterionImpact,
  type PsModelConfig,
} from '@/modules/prism/model';
import { currentEvaluation, ecvGate, isPrismComplete, noEcvReason } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model/prism-project';


function impactRow(row: CriterionImpact) {
  return (
    <li key={row.id} className="flex items-center justify-between">
      <span className="text-muted-foreground">{row.name}</span>
      <span className="font-semibold tabular-nums">{formatSigned(row.impact)}</span>
    </li>
  );
}

/** The ECV with the chance of a gain and the PI beside it, or why there is none. */
function EcvFigure({ project }: { project: PrismProject }) {
  const { ecv, productivityIndex } = project.financials;
  const gate = ecvGate(project);
  const reason = noEcvReason(project, gate);
  const outcomes = reason === null ? ecvOutcomes(project.financials, gate) : null;
  if (ecv === null || outcomes === null) {
    return (
      <>
        <p className="text-4xl font-black text-muted-foreground">{NO_VALUE}</p>
        <p className="text-xs text-muted-foreground">{reason}</p>
      </>
    );
  }
  const danger = STATUS_TONE.danger;
  return (
    <>
      {/* text-3xl below lg: at 768 a 4xl "-$508K" ran past its third-width card (B-22). */}
      <p className={`inline-flex max-w-full items-center gap-1 text-3xl font-black lg:text-4xl ${ecv < 0 ? danger.text : ''}`}>
        {ecv < 0 && <danger.Icon className="h-5 w-5 shrink-0" role="img" aria-label="negative ECV" />}
        {formatCurrencyShort(ecv)}
      </p>
      <p className="text-xs text-muted-foreground">on average, Gate {gate} formula</p>
      <dl className="mt-3 flex flex-col gap-1 text-xs">
        <div className="flex items-center justify-between">
          <dt className="text-muted-foreground">Chance of a gain</dt>
          <dd className="font-semibold tabular-nums">{formatChance(chanceOfGain(outcomes))}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt className="text-muted-foreground">Productivity index (PI)</dt>
          <dd className="font-semibold tabular-nums">{productivityIndex === undefined ? NO_VALUE : productivityIndex.toFixed(2)}</dd>
        </div>
      </dl>
    </>
  );
}

/**
 * PRISM score, Ps and ECV from the latest evaluation; nothing before the first one, and nothing for
 * an AI-adoption project, which has none (`currentEvaluation`; SPARK scores it, S-11).
 */
export function ProjectScoreCards({ project, psModel }: { project: PrismProject; psModel: PsModelConfig }) {
  const id = useId();
  const evaluation = currentEvaluation(project);
  if (!evaluation) return null;
  const { calculations } = evaluation;
  const jury = calculateAiJury(evaluation, psModel);
  const complete = isPrismComplete(calculations) ? calculations : null;
  const impact = complete ? rankCriteriaByImpact(complete.mainScores) : null;
  const strengths = impact ? impact.rows.filter((row) => row.impact > 0).slice(0, 3) : [];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            PRISM Score
          </CardTitle>
        </CardHeader>
        <CardContent>
          {complete ? (
            <>
              <p className="text-5xl font-black text-primary">
                {complete.totalScore.toFixed(1)}
              </p>
              <p className="text-xs text-muted-foreground">out of 100</p>
            </>
          ) : (
            <p className="text-2xl font-bold text-muted-foreground">{calculations.scoredCriteria} of 7 scored</p>
          )}
          {jury.median !== null && (
            <p className="mt-2 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">AI consensus</span>
              {jury.consensus === null ? (
                <span className="inline-flex items-center gap-1">
                  <AlertTriangle role="img" aria-label="Warning" className="h-3.5 w-3.5 text-warning" />
                  No consensus
                </span>
              ) : (
                <span className="font-semibold tabular-nums">{jury.consensus.toFixed(1)}</span>
              )}
            </p>
          )}
          {impact && (
            <div className="mt-3 flex flex-col gap-1 text-xs">
              <p id={`${id}-strengths`} className="text-muted-foreground">Top strengths</p>
              {strengths.length > 0 ? (
                <ul aria-labelledby={`${id}-strengths`} className="flex flex-col gap-1">{strengths.map(impactRow)}</ul>
              ) : (
                <p>None</p>
              )}
              <p id={`${id}-weakness`} className="mt-2 text-muted-foreground">Biggest weakness</p>
              {impact.weaknesses.length > 0 ? (
                <ul aria-labelledby={`${id}-weakness`} className="flex flex-col gap-1">{impact.weaknesses.map(impactRow)}</ul>
              ) : (
                <p>None</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {PS_PRISM_LABEL}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className={complete ? 'text-4xl font-black' : 'text-4xl font-black text-muted-foreground'}>
            {complete ? formatPs(complete.ps) : NO_VALUE}
          </p>
          <p className="text-xs text-muted-foreground italic">
            {PS_DISCLAIMER}
          </p>
        </CardContent>
      </Card>
      <Card data-tour="ecv">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            ECV
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EcvFigure project={project} />
        </CardContent>
      </Card>
    </div>
  );
}
