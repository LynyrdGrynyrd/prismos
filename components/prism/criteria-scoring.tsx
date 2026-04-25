'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { ScoreButtonGroup } from '@/components/shared/ScoreButtonGroup';
import { cn } from '@/lib/utils';
import { PRISM_CRITERIA } from '@/types/prism';
import { useLegacyPrismScoringSession } from './use-legacy-prism-scoring-session';

export function CriteriaScoring({
  scenarioId,
  activeRaterId,
}: {
  scenarioId: string;
  activeRaterId: string | null;
}) {
  const [openSections, setOpenSections] = useState<string[]>([PRISM_CRITERIA[0].id]);
  const { calculations, handleScoreChange, rater, scenario, scores } = useLegacyPrismScoringSession(
    scenarioId,
    activeRaterId,
  );

  if (!scenario || !rater) {
    return null;
  }

  return (
    <div className="space-y-3">
      {PRISM_CRITERIA.map((criterion) => {
        const isOpen = openSections.includes(criterion.id);
        const score = calculations.mainScores[criterion.id] ?? 0;

        return (
          <Card key={criterion.id} className="border-border/60 shadow-sm">
            <button
              type="button"
              onClick={() => setOpenSections((current) => current.includes(criterion.id)
                ? current.filter((value) => value !== criterion.id)
                : [...current, criterion.id])}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
            >
              <div>
                <p className="font-semibold">{criterion.name}</p>
                <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  Weight {(criterion.weight * 10).toFixed(0)}%
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-lg bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
                  {score.toFixed(1)}
                </span>
                <ChevronDown className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')} />
              </div>
            </button>
            {isOpen ? (
              <CardContent className="space-y-4 pt-0">
                {criterion.subFactors.map((subFactor) => {
                  const [lowLabel = 'Low', highLabel = 'High'] = subFactor.desc.split('|');
                  const rawValue = rater.scores[subFactor.id];
                  const buttonValue = typeof rawValue === 'number' && Number.isInteger(rawValue) ? rawValue : null;

                  return (
                    <div key={subFactor.id} className="space-y-2 rounded-lg border p-3">
                      <div>
                        <p className="text-sm font-medium">{subFactor.name}</p>
                        <p className="text-xs text-muted-foreground">{subFactor.desc.replace('|', ' vs ')}</p>
                      </div>
                      <ScoreButtonGroup
                        value={buttonValue}
                        onChange={(score) => handleScoreChange(subFactor.id, score)}
                        label={subFactor.name}
                      />
                      <div className="flex justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        <span>{lowLabel.trim()}</span>
                        <span>{highLabel.trim()}</span>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            ) : null}
          </Card>
        );
      })}
    </div>
  );
}
