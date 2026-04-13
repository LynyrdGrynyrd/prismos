'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useShallow } from 'zustand/shallow';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { calculateAllForScenario } from '@/lib/prism-calculations';
import { useStore } from '@/store';
import { useLegacyProject } from '@/store/legacy-hooks';
import { emptyScores, type PrismEvaluation, type Scenario } from '@/types/prism';
import { SectionErrorBoundary } from '@/components/shared/error-boundary';
import { CriteriaScoring } from './criteria-scoring';
import { FinancialsPanel } from './financials-panel';
import { RaterSelector } from './rater-selector';
import { ScenarioTabs } from './scenario-tabs';

const ResultsPanel = dynamic(
  () => import('./results-panel').then((m) => m.ResultsPanel),
  { ssr: false },
);

function createScenario(name: string): Scenario {
  const scenario: Scenario = {
    scenarioId: crypto.randomUUID(),
    name,
    evaluationMode: 'individual',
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

  return {
    ...scenario,
    calculations: calculateAllForScenario(scenario),
  };
}

function createEvaluation(): PrismEvaluation {
  const scenario = createScenario('Base Case');

  return {
    id: crypto.randomUUID(),
    evaluationDate: new Date().toISOString(),
    triggeredBy: 'gate-review',
    scenarios: [scenario],
    activeScenarioId: scenario.scenarioId,
  };
}

export function PrismDrawer({
  open,
  onOpenChange,
  projectId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string | null;
}) {
  const { currentEvaluation, startEvaluation, clearEvaluation, updateProject } = useStore(useShallow((state) => ({
    currentEvaluation: state.currentEvaluation,
    startEvaluation: state.startEvaluation,
    clearEvaluation: state.clearEvaluation,
    updateProject: state.updateProject,
  })));
  const project = useLegacyProject(projectId);
  const [activeRaterId, setActiveRaterId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const evaluation = createEvaluation();
      startEvaluation(evaluation);
      setActiveRaterId(evaluation.scenarios[0]?.raters[0]?.id ?? null);
    } else {
      clearEvaluation();
      setActiveRaterId(null);
    }
  }, [clearEvaluation, open, startEvaluation]);

  const activeScenario = useMemo(() => {
    return currentEvaluation?.scenarios.find(
      (scenario) => scenario.scenarioId === currentEvaluation.activeScenarioId,
    ) ?? null;
  }, [currentEvaluation]);

  useEffect(() => {
    if (!activeScenario) {
      return;
    }

    const nextActiveRater = activeScenario.raters.find((rater) => rater.id === activeRaterId) ?? activeScenario.raters[0] ?? null;
    setActiveRaterId(nextActiveRater?.id ?? null);
  }, [activeRaterId, activeScenario]);

  async function handleSave() {
    if (!project || !currentEvaluation) {
      return;
    }

    await updateProject(project.id, {
      evaluations: [...project.evaluations, currentEvaluation],
      auditLog: [
        ...project.auditLog,
        {
          timestamp: new Date().toISOString(),
          user: 'Director',
          change: 'PRISM evaluation saved',
        },
      ],
    });

    onOpenChange(false);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-[95vw] xl:max-w-[92vw]">
        <SheetHeader className="pr-8">
          <SheetTitle>PRISM Evaluation</SheetTitle>
          <SheetDescription>{project?.name ?? 'Project evaluation'}</SheetDescription>
        </SheetHeader>

        {activeScenario ? (
          <div className="mt-6 space-y-4">
            <ScenarioTabs />
            <RaterSelector
              scenarioId={activeScenario.scenarioId}
              activeRaterId={activeRaterId}
              onActiveRaterChange={setActiveRaterId}
            />

            <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-[1.25fr_0.9fr_1fr]">
              <SectionErrorBoundary fallbackLabel="Criteria Scoring">
                <CriteriaScoring scenarioId={activeScenario.scenarioId} activeRaterId={activeRaterId} />
              </SectionErrorBoundary>
              <SectionErrorBoundary fallbackLabel="PRISM Results">
                <ResultsPanel scenarioId={activeScenario.scenarioId} />
              </SectionErrorBoundary>
              <SectionErrorBoundary fallbackLabel="Financials">
                <FinancialsPanel scenarioId={activeScenario.scenarioId} />
              </SectionErrorBoundary>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={handleSave}>Save Evaluation</Button>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
