'use client';

import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { emptyScores, type Scenario } from '@/types/prism';
import { useStore } from '@/store';

function createScenario(name: string, mode: Scenario['evaluationMode']): Scenario {
  return {
    scenarioId: crypto.randomUUID(),
    name,
    evaluationMode: mode,
    raters: [
      {
        id: crypto.randomUUID(),
        name: 'Primary Rater',
        type: 'human',
        scores: emptyScores(),
      },
    ],
    financials: {
      developmentCost: 0,
      commercializationCost: 0,
      discountRate: 10,
      cashFlows: [
        { id: crypto.randomUUID(), year: 1, value: 0 },
        { id: crypto.randomUUID(), year: 2, value: 0 },
      ],
    },
    calculations: {
      mainScores: {},
      totalScore: 0,
      ps: 0,
      pv: 0,
      ecv: 0,
    },
  };
}

export function ScenarioTabs() {
  const evaluation = useStore((state) => state.currentEvaluation);
  const setActiveScenario = useStore((state) => state.setActiveScenario);
  const addScenario = useStore((state) => state.addScenario);

  if (!evaluation) {
    return null;
  }

  const activeScenario = evaluation.scenarios.find(
    (scenario) => scenario.scenarioId === evaluation.activeScenarioId,
  );

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-card p-3 shadow-sm">
      {evaluation.scenarios.map((scenario) => (
        <Button
          key={scenario.scenarioId}
          variant={scenario.scenarioId === evaluation.activeScenarioId ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => setActiveScenario(scenario.scenarioId)}
          className="rounded-lg"
        >
          {scenario.name}
        </Button>
      ))}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => addScenario(createScenario(`Scenario ${evaluation.scenarios.length + 1}`, activeScenario?.evaluationMode ?? 'individual'))}
      >
        <Plus className="h-4 w-4" />
        Add Scenario
      </Button>
    </div>
  );
}
