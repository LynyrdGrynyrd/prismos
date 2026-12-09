'use client';

import { TrendingDown, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import { PRISM_CRITERIA } from '@/modules/prism/model';
import { currentEvaluation, isPrismComplete } from '@/modules/projects/model';
import type { PrismProject } from '@/modules/projects/model/prism-project';

/** PRISM score, Ps and ECV from the latest evaluation; nothing before the first one. */
export function ProjectScoreCards({ project }: { project: PrismProject }) {
  const calculations = currentEvaluation(project)?.calculations;
  if (!calculations) return null;
  const complete = isPrismComplete(calculations) ? calculations : null;

  const top3Scores = complete
    ? Object.entries(complete.mainScores)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
    : [];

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
          {top3Scores.length > 0 && (
            <div className="mt-3 space-y-1">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Top Strengths</p>
              {top3Scores.map(([key, val]) => {
                const criterion = PRISM_CRITERIA.find(c => c.id === key);
                return (
                  <div key={key} className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{criterion?.name ?? key}</span>
                    <span className="font-semibold tabular-nums">{(val as number).toFixed(1)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Ps (Probability of Success)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className={complete ? 'text-4xl font-black' : 'text-4xl font-black text-muted-foreground'}>
            {complete ? `${complete.ps.toFixed(0)}%` : '—'}
          </p>
          <p className="text-xs text-muted-foreground italic">
            Approximation based on published validation data (Cooper, 2025)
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
              <p className="text-4xl font-black text-muted-foreground">--</p>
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
