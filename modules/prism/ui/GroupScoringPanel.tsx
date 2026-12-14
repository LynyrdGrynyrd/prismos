'use client';

/**
 * GroupScoringPanel: the raters, how far the team's raters agree, and the AI jury (P-03).
 *
 * The team's score comes from human raters only (`calculateAllPrism`). AI runs vote in the
 * AI jury, one vote per model; its consensus is compared with the team, never averaged in.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 * @see Cooper, R.G. (2026). "Finding the CORE Truth: How a Consensus of AI Models Sharpens
 *      New-Product Investment Decisions." PDMA kHUB.
 */

import { useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { Bot, Plus, User, X } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { cn } from '@/shared/lib/utils';
import { calculateAiJury } from '@/modules/prism/model/ai-jury';
import { calculateCriterionScore, raterResult } from '@/modules/prism/model/prism-calculator';
import { useStore } from '@/composition/store';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import { PS_DISCLAIMER, formatPs } from '@/modules/prism/model';
import type { PrismRater } from '@/modules/projects/model';
import { AddAiRaterModal } from './AddAiRaterModal';
import { AiJuryCard } from './AiJuryCard';
import { DebateZonePanel } from './DebateZonePanel';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface GroupScoringPanelProps {
  projectId: string;
  evaluationId: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function GroupScoringPanel({ projectId, evaluationId }: GroupScoringPanelProps) {
  const { prismProjects, portfolioSettings, removePrismRater } = useStore(
    useShallow((s) => ({
      prismProjects: s.prismProjects,
      portfolioSettings: s.portfolioSettings,
      removePrismRater: s.removePrismRater,
    })),
  );

  const [addAiOpen, setAddAiOpen] = useState(false);
  const addAiButton = useRef<HTMLButtonElement>(null);

  const evaluation = useMemo(() => {
    const project = prismProjects.find((p) => p.id === projectId);
    return project?.prismEvaluations.find((e) => e.id === evaluationId) ?? null;
  }, [prismProjects, projectId, evaluationId]);

  const psModel = portfolioSettings.psModel;

  const raters = useMemo(() => evaluation?.raters ?? [], [evaluation]);
  const raterScores = useMemo(() => evaluation?.raterScores ?? [], [evaluation]);
  const teamRaterCount = raters.filter((r) => r.type === 'human').length;
  const jury = useMemo(() => (evaluation ? calculateAiJury(evaluation, psModel) : null), [evaluation, psModel]);

  // Per-rater criterion scores for accordion display
  const perRaterCriterionScores = useMemo(() => {
    return raters.map((rater) => {
      const scores: Record<string, number> = {};
      for (const criterion of PRISM_CRITERIA) {
        scores[criterion.id] = calculateCriterionScore([rater], raterScores, criterion.id);
      }
      // No total or Ps until this rater has scored every sub-factor.
      return { rater, scores, result: raterResult(rater, raterScores, psModel) };
    });
  }, [raters, raterScores, psModel]);

  if (!evaluation || !jury) {
    return (
      <p className="text-sm text-muted-foreground p-4">Evaluation not found.</p>
    );
  }
  const { groupStats } = evaluation.calculations;

  return (
    <div className="space-y-6">
      {/* Rater Badges Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {raters.map((rater) => (
          <RaterBadge
            key={rater.id}
            rater={rater}
            onRemove={
              // Only allow removing AI raters; primary human rater is protected
              rater.type === 'ai-generated'
                ? () => removePrismRater(projectId, evaluationId, rater.id)
                : undefined
            }
            onFocusLost={() => addAiButton.current?.focus()}
          />
        ))}
        <Button
          ref={addAiButton}
          variant="outline"
          size="sm"
          className="h-7 gap-1.5 text-xs"
          onClick={() => setAddAiOpen(true)}
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          Add AI Rater
        </Button>
      </div>

      {/* Consensus Quality */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Consensus Quality
            </CardTitle>
            <Badge variant="secondary" className="text-xs">
              n={teamRaterCount} team rater{teamRaterCount !== 1 ? 's' : ''}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {groupStats === undefined ? (
            <p className="text-sm text-muted-foreground">Needs 2 team raters</p>
          ) : (
            <div className="space-y-1.5">
              {PRISM_CRITERIA.filter((criterion) => criterion.id in groupStats.standardDeviations).map((criterion) => {
                const sigma = groupStats.standardDeviations[criterion.id] ?? 0;
                const isDebate = groupStats.debateZones.includes(criterion.id);
                return (
                  <div key={criterion.id} className="flex items-center gap-3 text-xs">
                    <span className="w-8 font-mono font-semibold shrink-0">{criterion.id}</span>
                    <span className="flex-1 text-muted-foreground truncate">{criterion.name}</span>
                    <span
                      className={cn(
                        'w-16 text-right tabular-nums',
                        isDebate ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-muted-foreground',
                      )}
                    >
                      σ={sigma.toFixed(2)}
                    </span>
                    {isDebate && (
                      <Badge
                        variant="outline"
                        className="h-4 border-rose-300 bg-rose-50 px-1 text-[10px] text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300"
                      >
                        Debate
                      </Badge>
                    )}
                  </div>
                );
              })}
              <p className="pt-1 text-[10px] text-muted-foreground italic">
                Debate zone (σ &gt; 1.5) is a PrismOS UX convention, not a Cooper-derived threshold.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Per-Rater Accordion */}
      {raters.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Per-Rater Scores
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <Accordion type="multiple" className="space-y-1">
              {perRaterCriterionScores.map(({ rater, scores, result }) => (
                <AccordionItem
                  key={rater.id}
                  value={rater.id}
                  className="rounded-md border border-border/60 px-3"
                >
                  <AccordionTrigger className="py-2 text-sm hover:no-underline">
                    <div className="flex items-center gap-2 text-left">
                      {rater.type === 'human' ? (
                        <User className="h-3.5 w-3.5 shrink-0 text-navy-800 dark:text-blue-300" aria-hidden="true" />
                      ) : (
                        <Bot className="h-3.5 w-3.5 shrink-0 text-warm-amber-500" aria-hidden="true" />
                      )}
                      <span className="font-medium">{rater.name}</span>
                      <span className="ml-1 text-xs text-muted-foreground">
                        {result.total !== null ? (
                          <>Total {result.total.toFixed(1)} &rarr; Ps {formatPs(result.ps)}</>
                        ) : (
                          `${result.scored.length} of ${PRISM_CRITERIA.length} scored`
                        )}
                      </span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="pb-2">
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      {PRISM_CRITERIA.map((criterion) => (
                        <span key={criterion.id} className="tabular-nums">
                          <span className="font-semibold">{criterion.id}</span>{' '}
                          <span className="text-muted-foreground">{(scores[criterion.id] ?? 0).toFixed(1)}</span>
                        </span>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
            <p className="pt-2 text-[10px] italic text-muted-foreground">{PS_DISCLAIMER}</p>
          </CardContent>
        </Card>
      )}

      <AiJuryCard projectId={projectId} evaluationId={evaluationId} evaluation={evaluation} psModel={psModel} />

      {jury.criterionGaps.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Team vs AI Consensus
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DebateZonePanel gaps={jury.criterionGaps} />
          </CardContent>
        </Card>
      )}

      {addAiOpen ? (
        <AddAiRaterModal
          open
          onOpenChange={setAddAiOpen}
          projectId={projectId}
          evaluationId={evaluationId}
        />
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

interface RaterBadgeProps {
  rater: PrismRater;
  onRemove?: (() => void) | undefined;
  /** Where focus goes once the rater, and its remove button, are gone. */
  onFocusLost: () => void;
}

function RaterBadge({ rater, onRemove, onFocusLost }: RaterBadgeProps) {
  const isHuman = rater.type === 'human';
  const removeButton = useRef<HTMLButtonElement>(null);
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        isHuman
          ? 'border-blue-200 bg-blue-50 text-navy-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200'
          : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200',
      )}
    >
      {isHuman ? (
        <User className="h-3 w-3" aria-hidden="true" />
      ) : (
        <Bot className="h-3 w-3" aria-hidden="true" />
      )}
      <span>{rater.name}</span>
      {/* A run's scores move the AI consensus: removing it asks first, from a 24px target (B-16). */}
      {onRemove && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button
              ref={removeButton}
              type="button"
              className="-my-1 -mr-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full opacity-60 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`Remove ${rater.name}`}
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent
            onCloseAutoFocus={(event) => {
              if (removeButton.current?.isConnected) return;
              event.preventDefault();
              onFocusLost();
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Remove {rater.name} and its scores?</AlertDialogTitle>
              <AlertDialogDescription>Its vote leaves the AI jury.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={onRemove}
              >
                Remove Rater
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
