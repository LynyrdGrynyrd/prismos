'use client';

import { Plus, User, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store';
import { emptyScores, type Scenario } from '@/types/prism';

export function RaterSelector({
  scenarioId,
  activeRaterId,
  onActiveRaterChange,
}: {
  scenarioId: string;
  activeRaterId: string | null;
  onActiveRaterChange: (raterId: string) => void;
}) {
  const evaluation = useStore((state) => state.currentEvaluation);
  const addRater = useStore((state) => state.addRater);
  const setScenarioMode = useStore((state) => state.setScenarioMode);

  const scenario = evaluation?.scenarios.find((candidate) => candidate.scenarioId === scenarioId);

  if (!scenario) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-card p-3 shadow-sm">
      <div className="flex items-center gap-2 rounded-lg bg-muted p-1">
        <Button
          variant={scenario.evaluationMode === 'individual' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setScenarioMode(scenarioId, 'individual')}
        >
          <User className="h-4 w-4" />
          Individual
        </Button>
        <Button
          variant={scenario.evaluationMode === 'group' ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => setScenarioMode(scenarioId, 'group')}
        >
          <Users className="h-4 w-4" />
          Group
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {scenario.raters.map((rater) => (
          <Button
            key={rater.id}
            variant={rater.id === activeRaterId ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => onActiveRaterChange(rater.id)}
          >
            {rater.name}
          </Button>
        ))}

        {scenario.evaluationMode === 'group' ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const rater = {
                id: crypto.randomUUID(),
                name: `Rater ${scenario.raters.length + 1}`,
                type: 'human' as const,
                scores: emptyScores(),
              };
              addRater(scenarioId, rater);
              onActiveRaterChange(rater.id);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Rater
          </Button>
        ) : null}
      </div>
    </div>
  );
}
