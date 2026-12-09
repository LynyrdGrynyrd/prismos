'use client';

/**
 * GroupScoringPanel — multi-rater PRISM evaluation with Human vs AI comparison.
 *
 * Shows:
 *  - Rater badges bar (human + AI raters, + Add AI Rater)
 *  - Consensus Quality header with rater count badge
 *  - Per-rater accordion (criterion scores per rater)
 *  - Side-by-side Human vs AI comparison (NOT averaged per Cooper's guidance)
 *  - DebateZonePanel for high-disagreement criteria
 *
 * Human consensus = average of human-type raters ONLY.
 * AI assessment   = average of ai-generated raters ONLY.
 * These pools are NEVER merged (Cooper, 2025 — AI-PRISM methodology).
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 * @see Cooper, R.G. (2024/2025). "AI-PRISM." PDMA kHUB.
 */

import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { Bot, Plus, User, X } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { cn } from '@/shared/lib/utils';
import { formatPercent } from '@/shared/lib/format-utils';
import {
  calculateCriterionScore,
  calculateGroupStats,
  calculatePs,
  calculateTotalPrismScore,
} from '@/modules/prism/model/prism-calculator';
import { useStore } from '@/composition/store';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import type { PrismRater, PrismRaterScores } from '@/modules/projects/model';
import { AddAiRaterModal } from './AddAiRaterModal';
import { DebateZonePanel } from './DebateZonePanel';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface GroupScoringPanelProps {
  projectId: string;
  evaluationId: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Compute per-criterion weighted scores for a subset of raters.
 * Returns a Record<criterionId, averageScore>.
 */
function computePoolScores(
  raters: PrismRater[],
  raterScores: PrismRaterScores[],
): Record<string, number> {
  if (raters.length === 0) return {};
  const result: Record<string, number> = {};
  for (const criterion of PRISM_CRITERIA) {
    result[criterion.id] = calculateCriterionScore(raters, raterScores, criterion.id);
  }
  return result;
}

/**
 * Compute total PRISM score and Ps for a subset of raters using the given psModel.
 */
function computePoolSummary(
  raters: PrismRater[],
  raterScores: PrismRaterScores[],
  psModel: Parameters<typeof calculatePs>[1],
): { totalScore: number; ps: number } {
  if (raters.length === 0) return { totalScore: 0, ps: 0 };
  const totalScore = calculateTotalPrismScore(raters, raterScores);
  const ps = calculatePs(totalScore, psModel);
  return { totalScore, ps };
}

/** Criterion names lookup from PRISM_CRITERIA */
const CRITERION_NAMES: Record<string, string> = Object.fromEntries(
  PRISM_CRITERIA.map((c) => [c.id, c.name]),
);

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

  const evaluation = useMemo(() => {
    const project = prismProjects.find((p) => p.id === projectId);
    return project?.prismEvaluations.find((e) => e.id === evaluationId) ?? null;
  }, [prismProjects, projectId, evaluationId]);

  const psModel = portfolioSettings.psModel;

  const raters = useMemo(() => evaluation?.raters ?? [], [evaluation]);
  const raterScores = useMemo(() => evaluation?.raterScores ?? [], [evaluation]);

  // Split rater pools
  const humanRaters = useMemo(() => raters.filter((r) => r.type === 'human'), [raters]);
  const aiRaters = useMemo(() => raters.filter((r) => r.type === 'ai-generated'), [raters]);

  // Per-pool criterion scores (for DebateZonePanel and comparison)
  const humanScores = useMemo(
    () => computePoolScores(humanRaters, raterScores),
    [humanRaters, raterScores],
  );
  const aiScores = useMemo(
    () => computePoolScores(aiRaters, raterScores),
    [aiRaters, raterScores],
  );

  // Per-pool Ps summaries
  const humanSummary = useMemo(
    () => computePoolSummary(humanRaters, raterScores, psModel),
    [humanRaters, raterScores, psModel],
  );
  const aiSummary = useMemo(
    () => computePoolSummary(aiRaters, raterScores, psModel),
    [aiRaters, raterScores, psModel],
  );

  // Group stats across ALL raters (for debate zones in the consensus section)
  const groupStats = useMemo(
    () => calculateGroupStats(raters, raterScores),
    [raters, raterScores],
  );

  // Per-rater criterion scores for accordion display
  const perRaterCriterionScores = useMemo(() => {
    return raters.map((rater) => {
      const scores: Record<string, number> = {};
      for (const criterion of PRISM_CRITERIA) {
        scores[criterion.id] = calculateCriterionScore([rater], raterScores, criterion.id);
      }
      const total = calculateTotalPrismScore([rater], raterScores);
      const ps = calculatePs(total, psModel);
      return { rater, scores, total, ps };
    });
  }, [raters, raterScores, psModel]);

  if (!evaluation) {
    return (
      <p className="text-sm text-muted-foreground p-4">Evaluation not found.</p>
    );
  }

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
          />
        ))}
        <Button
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
              n={raters.length} rater{raters.length !== 1 ? 's' : ''}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {raters.length < 2 ? (
            <p className="text-sm text-muted-foreground">
              Add an AI rater to see inter-rater agreement statistics.
            </p>
          ) : (
            <div className="space-y-1.5">
              {PRISM_CRITERIA.map((criterion) => {
                const sigma = groupStats.stdDevs[criterion.id] ?? 0;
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
              {perRaterCriterionScores.map(({ rater, scores, total, ps: raterPs }) => (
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
                        Total {total.toFixed(1)} &rarr; Ps {formatPercent(raterPs)}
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
          </CardContent>
        </Card>
      )}

      {/* Side-by-Side Human vs AI Comparison */}
      {(humanRaters.length > 0 || aiRaters.length > 0) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Human vs AI Comparison
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Summary row */}
            <div className="grid grid-cols-2 gap-4">
              {/* Human */}
              <ComparisonSummaryCard
                label="Human Consensus"
                icon={<User className="h-4 w-4 text-navy-800 dark:text-blue-300" aria-hidden="true" />}
                raterCount={humanRaters.length}
                totalScore={humanSummary.totalScore}
                ps={humanSummary.ps}
                colorClass="text-navy-800 dark:text-blue-300"
                bgClass="bg-navy-800/10"
                enabled={humanRaters.length > 0}
              />
              {/* AI */}
              <ComparisonSummaryCard
                label="AI Assessment"
                icon={<Bot className="h-4 w-4 text-warm-amber-500" aria-hidden="true" />}
                raterCount={aiRaters.length}
                totalScore={aiSummary.totalScore}
                ps={aiSummary.ps}
                colorClass="text-amber-600 dark:text-amber-400"
                bgClass="bg-amber-100 dark:bg-amber-950/50"
                enabled={aiRaters.length > 0}
              />
            </div>

            {/* Criterion-level deltas */}
            {humanRaters.length > 0 && aiRaters.length > 0 && (
              <DeltaTable humanScores={humanScores} aiScores={aiScores} />
            )}

            {/* Ps disclaimer */}
            <p className="text-[10px] italic text-muted-foreground">
              Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed.
              Human and AI pools are evaluated separately — do NOT average the two (AI-PRISM methodology).
            </p>
          </CardContent>
        </Card>
      )}

      {/* Debate Zone Panel */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Debate Zone
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DebateZonePanel
            humanScores={humanScores}
            aiScores={aiScores}
            criteriaNames={CRITERION_NAMES}
          />
        </CardContent>
      </Card>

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
}

function RaterBadge({ rater, onRemove }: RaterBadgeProps) {
  const isHuman = rater.type === 'human';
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
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="ml-0.5 rounded-full p-0.5 opacity-60 hover:opacity-100"
          aria-label={`Remove ${rater.name}`}
        >
          <X className="h-2.5 w-2.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

interface ComparisonSummaryCardProps {
  label: string;
  icon: React.ReactNode;
  raterCount: number;
  totalScore: number;
  ps: number;
  colorClass: string;
  bgClass: string;
  enabled: boolean;
}

function ComparisonSummaryCard({
  label,
  icon,
  raterCount,
  totalScore,
  ps,
  colorClass,
  bgClass,
  enabled,
}: ComparisonSummaryCardProps) {
  return (
    <div className={cn('rounded-lg border p-3', enabled ? bgClass : 'bg-muted/30 opacity-50')}>
      <div className="mb-1.5 flex items-center gap-1.5">
        {icon}
        <span className="text-xs font-semibold">{label}</span>
      </div>
      {enabled ? (
        <>
          <p className={cn('text-2xl font-bold tabular-nums', colorClass)}>
            {formatPercent(ps)}
          </p>
          <p className="text-xs text-muted-foreground">
            Total {totalScore.toFixed(1)} &bull; {raterCount} rater{raterCount !== 1 ? 's' : ''}
          </p>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">No raters yet</p>
      )}
    </div>
  );
}

interface DeltaTableProps {
  humanScores: Record<string, number>;
  aiScores: Record<string, number>;
}

const DELTA_HIGHLIGHT_THRESHOLD = 1.5;

function DeltaTable({ humanScores, aiScores }: DeltaTableProps) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
        Criterion Deltas (Human - AI)
      </p>
      <div className="overflow-hidden rounded-md border text-xs">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-3 py-1.5 text-left font-semibold">Criterion</th>
              <th className="px-3 py-1.5 text-right font-semibold">Human</th>
              <th className="px-3 py-1.5 text-right font-semibold">AI</th>
              <th className="px-3 py-1.5 text-right font-semibold">|Δ|</th>
            </tr>
          </thead>
          <tbody>
            {PRISM_CRITERIA.map((criterion) => {
              const human = humanScores[criterion.id] ?? 0;
              const ai = aiScores[criterion.id] ?? 0;
              const delta = human - ai;
              const absDelta = Math.abs(delta);
              const highlight = absDelta > DELTA_HIGHLIGHT_THRESHOLD;
              return (
                <tr
                  key={criterion.id}
                  className={cn(
                    'border-b last:border-b-0',
                    highlight && 'bg-rose-50 dark:bg-rose-950/30',
                  )}
                >
                  <td className="px-3 py-1.5">
                    <span className="font-semibold">{criterion.id}</span>
                    <span className="ml-1.5 text-muted-foreground hidden sm:inline">{criterion.name}</span>
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{human.toFixed(1)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{ai.toFixed(1)}</td>
                  <td
                    className={cn(
                      'px-3 py-1.5 text-right tabular-nums font-semibold',
                      highlight
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-muted-foreground',
                    )}
                  >
                    {delta > 0 ? '+' : ''}{delta.toFixed(1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
