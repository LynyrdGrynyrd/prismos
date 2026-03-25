'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store';
import { calculateAllPrism } from '@/lib/prism-calculator';
import { PRISM_CRITERIA } from '@/types/prism-criteria';
import type { PrismEvaluationModel } from '@/types/prism-evaluation';
import { PrismScoringForm } from './PrismScoringForm';
import { PrismRadarChart } from './PrismRadarChart';
import { PsDisplay } from './PsDisplay';
import { ImpactChart } from './ImpactChart';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PrismScoringViewProps {
  projectId: string;
}

// ---------------------------------------------------------------------------
// Empty calculations for initial state
// ---------------------------------------------------------------------------

const EMPTY_CALCULATIONS = {
  mainScores: Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, 0])),
  totalScore: 0,
  ps: 0,
  psModel: 'lookup' as const,
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Composed PRISM scoring view — scoring form on left/top, results on right/bottom.
 * Wires up the PrismOS Zustand store (prism-evaluation-slice) for data flow.
 * Individual mode only for Phase 1 (no GroupScoringPanel, no ScenarioManager).
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export function PrismScoringView({ projectId }: PrismScoringViewProps) {
  const {
    prismProjects,
    portfolioSettings,
    createEvaluation,
    updatePrismRaterScore,
  } = useStore(
    useShallow((state) => ({
      prismProjects: state.prismProjects,
      portfolioSettings: state.portfolioSettings,
      createEvaluation: state.createEvaluation,
      updatePrismRaterScore: state.updatePrismRaterScore,
    })),
  );

  const project = useMemo(
    () => prismProjects.find((p) => p.id === projectId),
    [prismProjects, projectId],
  );

  // Active evaluation — use first or auto-create
  const [activeEvalId, setActiveEvalId] = useState<string | null>(null);

  // Auto-create an individual evaluation if none exists
  useEffect(() => {
    if (!project) return;

    if (project.prismEvaluations.length === 0) {
      const now = new Date().toISOString();
      const raterId = crypto.randomUUID();
      const evalId = crypto.randomUUID();

      const newEval: PrismEvaluationModel = {
        id: evalId,
        projectId,
        name: 'Initial Evaluation',
        mode: 'individual',
        raters: [{ id: raterId, name: 'Primary Rater', type: 'human' }],
        raterScores: [],
        calculations: EMPTY_CALCULATIONS,
        createdAt: now,
        updatedAt: now,
      };
      createEvaluation(projectId, newEval);
      setActiveEvalId(evalId);
    } else {
      setActiveEvalId(project.prismEvaluations[0].id);
    }
  }, [project, projectId, createEvaluation]);

  const evaluation = useMemo(
    () => project?.prismEvaluations.find((e) => e.id === activeEvalId) ?? null,
    [project, activeEvalId],
  );

  const raterId = evaluation?.raters[0]?.id ?? null;

  // Build flat scores map from rater's scores
  const scores: Record<string, number | null> = useMemo(() => {
    if (!evaluation || !raterId) return {};
    const raterScoreSet = evaluation.raterScores.find((rs) => rs.raterId === raterId);
    if (!raterScoreSet) return {};

    const flat: Record<string, number | null> = {};
    for (const cs of raterScoreSet.criterionScores) {
      for (const sf of cs.subFactorScores) {
        flat[sf.subFactorId] = sf.score;
      }
    }
    return flat;
  }, [evaluation, raterId]);

  const calculations = evaluation?.calculations ?? EMPTY_CALCULATIONS;

  const handleScoreChange = useCallback(
    (criterionId: string, subFactorId: string, score: number) => {
      if (!activeEvalId || !raterId) return;
      updatePrismRaterScore(projectId, activeEvalId, raterId, criterionId, subFactorId, score);
    },
    [projectId, activeEvalId, raterId, updatePrismRaterScore],
  );

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 p-8">
        <p className="text-muted-foreground">Project not found.</p>
        <Button asChild variant="outline" size="sm">
          <Link href="/pipeline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Pipeline
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button asChild variant="ghost" size="sm">
          <Link href="/pipeline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Link>
        </Button>
        <div>
          <h1 className="text-xl font-bold">{project.name}</h1>
          <p className="text-sm text-muted-foreground">PRISM Scoring — Individual Mode</p>
        </div>
      </div>

      {/* Two-column layout: scoring on left, results on right */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Left column — scoring form */}
        <PrismScoringForm
          calculations={calculations}
          scores={scores}
          onScoreChange={handleScoreChange}
        />

        {/* Right column — results */}
        <div className="space-y-4">
          <PsDisplay calculations={calculations} />
          <ImpactChart calculations={calculations} />
          <PrismRadarChart calculations={calculations} />
        </div>
      </div>
    </div>
  );
}
