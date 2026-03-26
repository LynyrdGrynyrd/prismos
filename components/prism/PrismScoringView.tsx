'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { ArrowLeft, Bot, Info, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useStore } from '@/store';
import { calculateAllPrism } from '@/lib/prism-calculator';
import { PRISM_CRITERIA } from '@/types/prism-criteria';
import type { PrismEvaluationModel } from '@/types/prism-evaluation';
import { PrismScoringForm } from './PrismScoringForm';
import { PrismRadarChart } from './PrismRadarChart';
import { PsDisplay } from './PsDisplay';
import { ImpactChart } from './ImpactChart';
import { PromptGeneratorModal } from './PromptGeneratorModal';
import { GroupScoringPanel } from './GroupScoringPanel';
import { AddAiRaterModal } from './AddAiRaterModal';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const GROUP_CALLOUT_KEY = 'prismos-group-mode-callout-dismissed';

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

  const [promptModalOpen, setPromptModalOpen] = useState(false);
  const [addAiOpen, setAddAiOpen] = useState(false);
  const [mode, setMode] = useState<'individual' | 'group'>('individual');
  const [calloutDismissed, setCalloutDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(GROUP_CALLOUT_KEY) === 'true';
  });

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

  // Collect per-criterion mainScores from the latest evaluation of every OTHER project
  const portfolioScores: Record<string, number[]> = useMemo(() => {
    const result: Record<string, number[]> = {};
    for (const p of prismProjects) {
      if (p.id === projectId) continue;
      const latest = p.prismEvaluations[p.prismEvaluations.length - 1];
      if (!latest) continue;
      for (const [criterionId, score] of Object.entries(latest.calculations.mainScores)) {
        if (!result[criterionId]) result[criterionId] = [];
        result[criterionId].push(score);
      }
    }
    return result;
  }, [prismProjects, projectId]);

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

  const handleDismissCallout = () => {
    setCalloutDismissed(true);
    localStorage.setItem(GROUP_CALLOUT_KEY, 'true');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4 flex-wrap">
        <Button asChild variant="ghost" size="sm">
          <Link href="/pipeline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Link>
        </Button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold truncate">{project.name}</h1>
          <p className="text-sm text-muted-foreground">PRISM Scoring</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAddAiOpen(true)}
            className="font-normal"
          >
            <Bot className="mr-2 h-4 w-4" />
            Add AI Rater
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPromptModalOpen(true)}
            className="font-normal"
          >
            <Sparkles className="mr-2 h-4 w-4" />
            Generate AI Prompt
          </Button>
        </div>
      </div>

      <PromptGeneratorModal
        open={promptModalOpen}
        onOpenChange={setPromptModalOpen}
        project={project}
      />

      {activeEvalId && (
        <AddAiRaterModal
          open={addAiOpen}
          onOpenChange={setAddAiOpen}
          projectId={projectId}
          evaluationId={activeEvalId}
        />
      )}

      {/* Mode tabs */}
      <Tabs value={mode} onValueChange={(v) => setMode(v as 'individual' | 'group')}>
        <TabsList>
          <TabsTrigger value="individual">Individual</TabsTrigger>
          <TabsTrigger value="group">Group</TabsTrigger>
        </TabsList>

        {/* Group mode onboarding callout */}
        {mode === 'group' && !calloutDismissed && (
          <div
            role="status"
            className="mt-4 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="flex-1">
              <strong>Group Mode</strong> enables multi-rater PRISM evaluation. Add AI raters by pasting AI-generated
              JSON scores, then compare Human and AI assessments side-by-side. High-disagreement criteria
              (σ &gt; 1.5) surface as Debate Zone items for facilitated discussion.
            </p>
            <button
              type="button"
              onClick={handleDismissCallout}
              className="ml-1 rounded p-0.5 opacity-60 hover:opacity-100"
              aria-label="Dismiss group mode callout"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Individual tab */}
        <TabsContent value="individual" className="mt-4">
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <PrismScoringForm
              calculations={calculations}
              scores={scores}
              onScoreChange={handleScoreChange}
              portfolioScores={portfolioScores}
            />
            <div className="space-y-4">
              <PsDisplay calculations={calculations} />
              <ImpactChart calculations={calculations} />
              <PrismRadarChart calculations={calculations} />
            </div>
          </div>
        </TabsContent>

        {/* Group tab */}
        <TabsContent value="group" className="mt-4">
          {activeEvalId ? (
            <GroupScoringPanel projectId={projectId} evaluationId={activeEvalId} />
          ) : (
            <p className="text-sm text-muted-foreground">Loading evaluation...</p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
