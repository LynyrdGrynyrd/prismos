'use client';

/**
 * GroupScoringPanel: the raters, the team's score or who it waits for, how far the raters agree,
 * and the AI jury (P-03).
 *
 * The team's score is the mean of the complete cards of human raters (`calculateAllPrism`). AI runs vote in the
 * AI jury, one vote per model; its consensus is compared with the team, never averaged in.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 * @see Cooper, R.G. (2026). "Finding the CORE Truth: How a Consensus of AI Models Sharpens
 *      New-Product Investment Decisions." PDMA kHUB.
 */

import { useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { Bot, Clock, Plus, User, UserPlus, X } from 'lucide-react';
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
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { cn } from '@/shared/lib/utils';
import { calculateAiJury } from '@/modules/prism/model/ai-jury';
import { calculateCriterionScore, raterResult } from '@/modules/prism/model/prism-calculator';
import { useStore } from '@/composition/store';
import { allows } from '@/platform/auth/permissions';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import { PS_DISCLAIMER, PS_PRISM_LABEL, formatPs, raterLabel } from '@/modules/prism/model';
import { DEBATE_ZONE_THRESHOLD } from '@/modules/prism/model/ps-model';
import { isPrismComplete, type PrismRater } from '@/modules/projects/model';
import { AddAiRaterModal } from './AddAiRaterModal';
import { AiJuryCard } from './AiJuryCard';
import { DebateZonePanel } from './DebateZonePanel';
import { RaterNameForm } from './RaterNameForm';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { NO_VALUE } from '@/shared/lib/format-utils';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface GroupScoringPanelProps {
  projectId: string;
  evaluationId: string;
  /** Adds a person by name; returns why it can't, or null once they are on the list. */
  onAddRater: (name: string) => string | null;
  /** Opens a person's card for scoring. */
  onOpenCard: (raterId: string) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function GroupScoringPanel({ projectId, evaluationId, onAddRater, onOpenCard }: GroupScoringPanelProps) {
  const { canEdit, prismProjects, portfolioSettings, removePrismRater } = useStore(
    useShallow((s) => ({
      canEdit: allows(s.viewerRole, 'edit:projects'),
      prismProjects: s.prismProjects,
      portfolioSettings: s.portfolioSettings,
      removePrismRater: s.removePrismRater,
    })),
  );

  const [addAiOpen, setAddAiOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const addAiButton = useRef<HTMLButtonElement>(null);

  const evaluation = useMemo(() => {
    const project = prismProjects.find((p) => p.id === projectId);
    return project?.prismEvaluations.find((e) => e.id === evaluationId) ?? null;
  }, [prismProjects, projectId, evaluationId]);

  const psModel = portfolioSettings.psModel;

  const raters = useMemo(() => evaluation?.raters ?? [], [evaluation]);
  const raterScores = useMemo(() => evaluation?.raterScores ?? [], [evaluation]);
  const jury = useMemo(() => (evaluation ? calculateAiJury(evaluation, psModel) : null), [evaluation, psModel]);

  // Per-rater criterion scores for accordion display
  const perRaterCriterionScores = useMemo(() => {
    return raters.map((rater) => {
      // No total or Ps until this rater has scored every sub-factor, and no criterion score until all of its own are.
      const result = raterResult(rater, raterScores, psModel);
      const scores: Record<string, number> = {};
      for (const criterion of result.scored) {
        scores[criterion.id] = calculateCriterionScore([rater], raterScores, criterion.id);
      }
      return { rater, name: raterLabel(rater, raters), scores, result };
    });
  }, [raters, raterScores, psModel]);

  if (!evaluation || !jury) {
    return (
      <p className="text-sm text-muted-foreground p-4">Evaluation not found.</p>
    );
  }
  const { calculations } = evaluation;
  const { groupStats } = calculations;
  const team = perRaterCriterionScores.filter(({ rater }) => rater.type === 'human');
  const waitingFor = team.filter(({ result }) => result.total === null);
  const complete = team.length - waitingFor.length;

  return (
    <div className="space-y-6">
      {/* Rater Badges Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {raters.map((rater) => (
          <RaterBadge
            key={rater.id}
            rater={rater}
            name={raterLabel(rater, raters)}
            onRemove={
              // An AI run comes off here, for a role the API lets take one off; a person is removed from
              // their own card, where Undo puts them back.
              canEdit && rater.type === 'ai-generated'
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

      <Card role="region" aria-labelledby="team-score-heading">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionHeader id="team-score-heading" title="Team Score" className="mb-0 flex-1" />
            <Badge variant="secondary" className="text-xs">
              {complete} of {team.length} finished
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {complete >= 2 && isPrismComplete(calculations) && (
            <div className="flex flex-wrap items-end gap-x-8 gap-y-2">
              <div>
                <p className="tabular-nums">
                  <span className="text-3xl font-bold text-primary">{calculations.totalScore.toFixed(1)}</span>
                  <span className="ml-1 text-sm text-muted-foreground">/ 100</span>
                </p>
                <p className="text-sm">Mean of {complete} raters</p>
              </div>
              <div>
                <p className="text-3xl font-bold tabular-nums">{formatPs(calculations.ps)}</p>
                <p className="text-sm">{PS_PRISM_LABEL}</p>
              </div>
              <p className="text-xs italic text-muted-foreground">{PS_DISCLAIMER}</p>
            </div>
          )}
          {waitingFor.length > 0 && (
            <div className="flex flex-col gap-1">
              <p id="waiting-for" className="text-sm font-medium">Waiting for</p>
              <ul aria-labelledby="waiting-for" className="flex flex-col divide-y">
                {waitingFor.map(({ rater, name, result }) => (
                  <li key={rater.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1 text-sm">
                    <Clock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="font-medium">{name}</span>
                    <span className="text-muted-foreground">{result.scored.length} of 7 scored</span>
                    <Button variant="outline" size="sm" className="ml-auto" aria-label={`Open ${name}’s card`} onClick={() => onOpenCard(rater.id)}>
                      Open Card
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {team.length < 2 && (
            <p className="flex items-center gap-2 text-sm font-medium">
              <UserPlus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              Needs a second rater
            </p>
          )}
          {/* In DB mode a member scores as themselves; adding someone without an account edits the project. */}
          {canEdit && (adding ? (
            <RaterNameForm
              label="New rater’s name"
              submitLabel="Add"
              autoFocus
              onSubmit={(name) => {
                const refused = onAddRater(name);
                if (refused === null) setAdding(false);
                return refused;
              }}
              onCancel={() => setAdding(false)}
            />
          ) : (
            <Button variant="outline" size="sm" className="self-start" onClick={() => setAdding(true)}>
              <Plus aria-hidden="true" />
              Add Rater
            </Button>
          ))}
        </CardContent>
      </Card>

      {/* The spread, once two people have scored one criterion */}
      {groupStats && (
        <Card>
          <CardHeader className="pb-2">
            <SectionHeader title="Consensus Quality" className="mb-0" />
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {PRISM_CRITERIA.map((criterion) => {
                const sigma = groupStats.standardDeviations[criterion.id];
                const isDebate = groupStats.debateZones.includes(criterion.id);
                return (
                  <div key={criterion.id} className="flex items-center gap-3 text-xs">
                    <span className="w-8 font-mono font-semibold shrink-0">{criterion.id}</span>
                    <span className="flex-1 text-muted-foreground truncate">{criterion.name}</span>
                    <span
                      className={cn(
                        'w-16 text-right tabular-nums',
                        isDebate ? 'font-semibold text-destructive' : 'text-muted-foreground',
                      )}
                    >
                      {sigma === undefined ? NO_VALUE : `σ=${sigma.toFixed(2)}`}
                    </span>
                    {isDebate && (
                      <Badge
                        variant="outline"
                        className="h-5 border-destructive/40 bg-destructive/10 px-1 text-xs text-destructive"
                      >
                        Debate
                      </Badge>
                    )}
                  </div>
                );
              })}
              <p className="pt-1 text-xs text-muted-foreground italic">
                Debate zone (σ &gt; {DEBATE_ZONE_THRESHOLD}) is a PrismOS UX convention, not a Cooper-derived threshold.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Per-Rater Accordion */}
      {raters.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <SectionHeader title="Per-Rater Scores" className="mb-0" />
          </CardHeader>
          <CardContent className="pt-0">
            <Accordion type="multiple" className="space-y-1">
              {perRaterCriterionScores.map(({ rater, name, scores, result }) => (
                <AccordionItem
                  key={rater.id}
                  value={rater.id}
                  className="rounded-md border border-border/60 px-3"
                >
                  <AccordionTrigger className="py-2 text-sm hover:no-underline">
                    <div className="flex items-center gap-2 text-left">
                      {rater.type === 'human' ? (
                        <User className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                      ) : (
                        <Bot className="h-3.5 w-3.5 shrink-0 text-accent-ink" aria-hidden="true" />
                      )}
                      <span className="font-medium">{name}</span>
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
                          <span className="text-muted-foreground">{scores[criterion.id]?.toFixed(1) ?? NO_VALUE}</span>
                        </span>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
            <p className="pt-2 text-xs italic text-muted-foreground">{PS_DISCLAIMER}</p>
          </CardContent>
        </Card>
      )}

      <AiJuryCard projectId={projectId} evaluationId={evaluationId} evaluation={evaluation} jury={jury} psModel={psModel} />

      {/* A framed chart, titled by its finding, as the AI jury above it (B-17). */}
      {jury.criterionGaps.length > 0 && <DebateZonePanel gaps={jury.criterionGaps} />}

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
  /** The name to show: a person nobody has named goes by place. */
  name: string;
  onRemove?: (() => void) | undefined;
  /** Where focus goes once the rater, and its remove button, are gone. */
  onFocusLost: () => void;
}

function RaterBadge({ rater, name, onRemove, onFocusLost }: RaterBadgeProps) {
  const isHuman = rater.type === 'human';
  const removeButton = useRef<HTMLButtonElement>(null);
  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        isHuman
          ? 'border-info/40 bg-info/10 text-info'
          : 'border-warning/40 bg-warning/10 text-warning',
      )}
    >
      {isHuman ? (
        <User className="h-3 w-3" aria-hidden="true" />
      ) : (
        <Bot className="h-3 w-3" aria-hidden="true" />
      )}
      <span>{name}</span>
      {/* A run's scores move the AI consensus: removing it asks first, from a 24px target (B-16). */}
      {onRemove && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button
              ref={removeButton}
              type="button"
              className="-my-1 -mr-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full opacity-60 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`Remove ${name}`}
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
              <AlertDialogTitle>Remove {name} and its scores?</AlertDialogTitle>
              <AlertDialogDescription>Its vote leaves the AI jury.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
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
