'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Bot, Sparkles, Undo2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { SparkScorecard } from '@/modules/strategy/ui/SparkScorecard';
import { VbsScorecard } from '@/modules/strategy/ui/VbsScorecard';
import { PrismScoringForm } from './PrismScoringForm';
import { PsDisplay } from './PsDisplay';
import { RaterBar } from './RaterBar';
import { usePrismScoringSession } from './use-prism-scoring-session';
import { ProjectHeader } from '@/modules/projects/ui/ProjectHeader';
import { ProjectNotFound } from '@/modules/projects/ui/ProjectNotFound';
import { isProductProject } from '@/modules/projects/model';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';

function PrismPanelSkeleton({
  title,
  description,
  heightClass = 'h-48',
}: {
  title: string;
  description: string;
  heightClass?: string;
}) {
  return (
    <Card>
      <CardHeader className="p-4">
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        <p className="text-sm text-muted-foreground">{description}</p>
        <div className={`${heightClass} animate-pulse rounded-md bg-muted/50`} />
      </CardContent>
    </Card>
  );
}

const ImpactChart = dynamic(
  () => import('./ImpactChart').then((mod) => mod.ImpactChart),
  {
    loading: () => (
      <PrismPanelSkeleton
        title="Loading strengths and weaknesses"
        description="Preparing the impact chart."
        heightClass="h-[280px]"
      />
    ),
  },
);

const PrismRadarChart = dynamic(
  () => import('./PrismRadarChart').then((mod) => mod.PrismRadarChart),
  {
    loading: () => (
      <PrismPanelSkeleton
        title="Loading criteria radar"
        description="Preparing the radar visualization."
        heightClass="h-24"
      />
    ),
  },
);

const PromptGeneratorModal = dynamic(
  () => import('./PromptGeneratorModal').then((mod) => mod.PromptGeneratorModal),
);

const AddAiRaterModal = dynamic(
  () => import('./AddAiRaterModal').then((mod) => mod.AddAiRaterModal),
);

const GroupScoringPanel = dynamic(
  () => import('./GroupScoringPanel').then((mod) => mod.GroupScoringPanel),
  {
    loading: () => (
      <PrismPanelSkeleton
        title="Loading group scoring"
        description="Preparing the multi-rater comparison workspace."
        heightClass="h-64"
      />
    ),
  },
);

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PrismScoringViewProps {
  projectId: string;
}

/**
 * Composed PRISM scoring view: the Individual tab has the raters and the open rater's own card on the
 * left or top, and that rater's results on the right or bottom; the Group tab has the GroupScoringPanel.
 * Wires up the PrismOS Zustand store (prism-evaluation-slice) for data flow.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export function PrismScoringView({ projectId }: PrismScoringViewProps) {
  const project = useStore((state) => state.prismProjects.find((candidate) => candidate.id === projectId));
  // PRISM predicts new-product success; an AI-adoption project is scored with SPARK instead,
  // and no PRISM evaluation is made for it.
  if (project && !isProductProject(project)) {
    return (
      <div className="space-y-6">
        <ProjectHeader project={project} current="prism" />
        <SparkScorecard project={project} />
      </div>
    );
  }
  return <PrismScoring projectId={projectId} />;
}

function PrismScoring({ projectId }: PrismScoringViewProps) {
  const session = usePrismScoringSession(projectId);
  const { activeEvalId, canUndo, earlierWordingUpdatedAt, ensureEvaluation, handleScoreChange, openCard, portfolioScores, project, scores, undo } = session;
  const [promptModalOpen, setPromptModalOpen] = useState(false);
  const [addAiOpen, setAddAiOpen] = useState(false);
  // Scores, AI raters and group sessions are PRISM work: run:prism in DB mode.
  const canScore = useStore((s) => allows(s.viewerRole, 'run:prism'));
  const canEdit = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const [mode, setMode] = useState<'individual' | 'group'>('individual');

  if (!project) return <ProjectNotFound />;
  const { calculations } = openCard;

  return (
    <div className="space-y-6">
      <ProjectHeader project={project} current="prism" />

      {promptModalOpen ? (
        <PromptGeneratorModal
          open={promptModalOpen}
          onOpenChange={setPromptModalOpen}
          project={project}
          // The prompts and research kept with the evaluation are the project's, not one rater's: a role
          // without edit:projects copies the prompt and keeps nothing.
          evaluationId={canEdit ? activeEvalId : null}
        />
      ) : null}

      {activeEvalId && addAiOpen ? (
        <AddAiRaterModal
          open={addAiOpen}
          onOpenChange={setAddAiOpen}
          projectId={projectId}
          evaluationId={activeEvalId}
        />
      ) : null}

      <Tabs
        value={mode}
        onValueChange={(v) => {
          if (v === 'group' && canScore) ensureEvaluation();
          setMode(v as 'individual' | 'group');
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList aria-label="Scoring mode">
            <TabsTrigger value="individual">Individual</TabsTrigger>
            <TabsTrigger value="group">Group</TabsTrigger>
          </TabsList>
          <div className="flex flex-wrap items-center gap-2">
            {/* Scores save on every tap; this takes the last one back (UX review, 2026-12-15). Always
                shown in Individual, off until there is a score to undo, so the form never shifts. */}
            {canScore && mode === 'individual' && (
              <Button variant="outline" size="sm" onClick={undo} disabled={!canUndo} className="font-normal">
                <Undo2 className="mr-2 h-4 w-4" aria-hidden="true" />
                Undo last score
              </Button>
            )}
            {/* The Group panel has its own Add AI Rater beside the raters it adds to. */}
            {canScore && mode === 'individual' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  ensureEvaluation();
                  setAddAiOpen(true);
                }}
                className="font-normal"
              >
                <Bot className="mr-2 h-4 w-4" />
                Add AI Rater
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setPromptModalOpen(true)} className="font-normal">
              <Sparkles className="mr-2 h-4 w-4" />
              Generate AI Prompt
            </Button>
          </div>
        </div>

        <TabsContent value="individual" className="mt-4">
          {/* On paper a block: Chromium lays a grid row that runs over a page break over the next one. */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] print:block print:space-y-6">
            <div className="flex min-w-0 flex-col gap-4">
              <RaterBar
                cards={session.cards}
                openCard={openCard}
                mayAdd={session.mayManage}
                mayRename={session.mayRename}
                mayRemove={session.mayManage && session.hasStoredRater}
                onOpen={session.openRaterCard}
                onAdd={session.addRater}
                onRename={session.renameOpenRater}
                onRemove={session.removeOpenRater}
              />
              {/* Read-only to a role without run:prism, and on another member's card. */}
              <fieldset disabled={!session.mayScore} className="min-w-0">
                <PrismScoringForm
                  raterName={openCard.name}
                  calculations={calculations}
                  teamTotal={session.teamTotal}
                  hidden={session.hidden}
                  scores={scores}
                  onScoreChange={handleScoreChange}
                  portfolioScores={portfolioScores}
                  {...(earlierWordingUpdatedAt && { earlierWordingUpdatedAt })}
                />
              </fieldset>
            </div>
            <div className="space-y-4">
              <PsDisplay calculations={calculations} />
              <ImpactChart calculations={calculations} />
              <PrismRadarChart calculations={calculations} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="group" className="mt-4">
          {activeEvalId ? (
            <fieldset disabled={!canScore} className="min-w-0">
              <GroupScoringPanel
                projectId={projectId}
                evaluationId={activeEvalId}
                onAddRater={session.addRater}
                onOpenCard={(raterId) => {
                  session.openRaterCard(raterId);
                  setMode('individual');
                }}
              />
            </fieldset>
          ) : (
            <p className="text-sm text-muted-foreground">{canScore ? 'Loading evaluation...' : 'No scores yet.'}</p>
          )}
        </TabsContent>
      </Tabs>

      {/* A second scorecard, apart from PRISM: it never feeds the PRISM score or Ps. */}
      <VbsScorecard project={project} />
    </div>
  );
}
