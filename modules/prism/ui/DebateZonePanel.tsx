'use client';

import { AlertTriangle } from 'lucide-react';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';

interface DebateZonePanelProps {
  humanScores: Record<string, number>;
  aiScores: Record<string, number>;
  criteriaNames: Record<string, string>;
}

const DIVERGENCE_THRESHOLD = 1.5;

export function DebateZonePanel({ humanScores, aiScores, criteriaNames }: DebateZonePanelProps) {
  const hasHuman = Object.keys(humanScores).length > 0;
  const hasAi = Object.keys(aiScores).length > 0;

  if (!hasHuman || !hasAi) {
    return (
      <p className="text-sm text-muted-foreground">
        Add an AI rater to see human vs AI comparison
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {PRISM_CRITERIA.map((criterion) => {
          const id = criterion.id;
          const displayName = criteriaNames[id] ?? criterion.name;
          const human = humanScores[id] ?? 0;
          const ai = aiScores[id] ?? 0;
          const delta = human - ai;
          const sigma = Math.abs(delta);
          const highDisagreement = sigma > DIVERGENCE_THRESHOLD;

          return (
            <div
              key={id}
              className={
                highDisagreement
                  ? 'border-l-4 border-l-warm-rose-600 pl-3 py-1'
                  : 'border-l-4 border-l-transparent pl-3 py-1'
              }
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-medium w-48 shrink-0">{displayName}</span>
                {highDisagreement && (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-warm-rose-600" />
                    <span className="text-xs text-warm-rose-600">High disagreement</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 flex-1">
                  <span className="text-xs text-muted-foreground w-12 shrink-0">Human</span>
                  <div className="flex-1 bg-muted rounded-sm h-5">
                    <div
                      className="h-5 rounded-sm bg-navy-800"
                      style={{ width: `${(human / 10) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs w-6 text-right">{human}</span>
                </div>
                <div className="flex items-center gap-1 flex-1">
                  <span className="text-xs text-muted-foreground w-6 shrink-0">AI</span>
                  <div className="flex-1 bg-muted rounded-sm h-5">
                    <div
                      className="h-5 rounded-sm bg-warm-amber-500"
                      style={{ width: `${(ai / 10) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs w-6 text-right">{ai}</span>
                </div>
                <div className="text-xs text-muted-foreground w-24 shrink-0 text-right">
                  <span>delta: {delta > 0 ? '+' : ''}{delta.toFixed(1)}</span>
                  <span className="ml-2">sigma: {sigma.toFixed(1)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground italic">
        Note: The 1.5-point divergence threshold is a UX design choice for surfacing discussion topics, not a statistically derived parameter.
      </p>
    </div>
  );
}
