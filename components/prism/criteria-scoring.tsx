'use client';

import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useStore } from '@/store';
import { PRISM_CRITERIA } from '@/types/prism';

function clampScore(value: number) {
  return Math.max(0, Math.min(10, value));
}

export function CriteriaScoring({
  scenarioId,
  activeRaterId,
}: {
  scenarioId: string;
  activeRaterId: string | null;
}) {
  const evaluation = useStore((state) => state.currentEvaluation);
  const updateRaterScore = useStore((state) => state.updateRaterScore);
  const [openSections, setOpenSections] = useState<string[]>([PRISM_CRITERIA[0].id]);

  const scenario = evaluation?.scenarios.find((candidate) => candidate.scenarioId === scenarioId);
  const rater = scenario?.raters.find((candidate) => candidate.id === activeRaterId) ?? scenario?.raters[0] ?? null;

  const scores = useMemo(() => scenario?.calculations.mainScores ?? {}, [scenario?.calculations.mainScores]);

  if (!scenario || !rater) {
    return null;
  }

  return (
    <div className="space-y-3">
      {PRISM_CRITERIA.map((criterion) => {
        const isOpen = openSections.includes(criterion.id);
        const score = scores[criterion.id] ?? 0;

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
                  const value = rater.scores[subFactor.id] ?? 0;

                  return (
                    <div key={subFactor.id} className="space-y-2 rounded-lg border p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium">{subFactor.name}</p>
                          <p className="text-xs text-muted-foreground">{subFactor.desc.replace('|', ' vs ')}</p>
                        </div>
                        <Input
                          type="number"
                          min={0}
                          max={10}
                          step={0.5}
                          value={value}
                          onChange={(event) => updateRaterScore(scenarioId, rater.id, subFactor.id, clampScore(Number(event.target.value)))}
                          className="h-8 w-20 text-center"
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        step={0.5}
                        value={value}
                        onChange={(event) => updateRaterScore(scenarioId, rater.id, subFactor.id, clampScore(Number(event.target.value)))}
                        className="w-full accent-primary"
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
