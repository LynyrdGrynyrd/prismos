'use client';

import { useId } from 'react';
import { AlertTriangle, TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { formatCurrencyShort, NO_VALUE } from '@/shared/lib/format-utils';
import {
  calculateAiJury,
  PS_DISCLAIMER,
  PS_PRISM_LABEL,
  formatPs,
  rankCriteriaByImpact,
  type CriterionImpact,
  type PsModelConfig,
} from '@/modules/prism/model';
import { currentEvaluation, isPrismComplete, isProductProject } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model/prism-project';

const SIGNED = new Intl.NumberFormat('en-US', {
  signDisplay: 'exceptZero',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function impactRow(row: CriterionImpact) {
  return (
    <li key={row.id} className="flex items-center justify-between">
      <span className="text-muted-foreground">{row.name}</span>
      <span className="font-semibold tabular-nums">{SIGNED.format(row.impact)}</span>
    </li>
  );
}

/**
 * PRISM score, Ps and ECV from the latest evaluation; nothing before the first one, and nothing for
 * an AI-adoption project, which SPARK scores instead (S-11).
 */
export function ProjectScoreCards({ project, psModel }: { project: PrismProject; psModel: PsModelConfig }) {
  const id = useId();
  const evaluation = currentEvaluation(project);
  if (!evaluation || !isProductProject(project)) return null;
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
              <p className="text-5xl font-black text-navy-800 dark:text-slate-100">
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
                  <AlertTriangle role="img" aria-label="Warning" className="h-3.5 w-3.5 text-[var(--viz-warning)]" />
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
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            ECV
          </CardTitle>
        </CardHeader>
        <CardContent>
          {project.financials.ecv === null ? (
            <>
              <p className="text-4xl font-black text-muted-foreground">{NO_VALUE}</p>
              <p className="text-xs text-muted-foreground">Gate 1: scorecard only</p>
            </>
          ) : (
            <>
              <p
                className={`inline-flex items-center gap-1 text-4xl font-black ${project.financials.ecv >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}
              >
                {project.financials.ecv >= 0 ? (
                  <TrendingUp className="h-5 w-5" aria-label="positive ECV" />
                ) : (
                  <TrendingDown className="h-5 w-5" aria-label="negative ECV" />
                )}
                {formatCurrencyShort(project.financials.ecv)}
              </p>
              <p className="text-xs text-muted-foreground">
                Gate {project.gateNumber} formula
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
