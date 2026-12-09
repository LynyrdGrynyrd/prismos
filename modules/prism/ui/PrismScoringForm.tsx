'use client';

import { useCallback, useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { Card, CardContent } from '@/shared/ui/card';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { cn } from '@/shared/lib/utils';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import type { CriterionDefinition } from '@/modules/prism/model/prism-criteria';
import type { PrismCalculations } from '@/modules/projects/model';
import { NO_VALUE } from '@/shared/lib/format-utils';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PrismScoringFormProps {
  /** Per-criterion weighted scores and totals from the store. */
  calculations: PrismCalculations;
  /**
   * Current sub-factor scores keyed by sub-factor ID.
   * Sourced from the active rater's score set.
   */
  scores: Record<string, number | null>;
  /** Callback when a sub-factor score changes. */
  onScoreChange: (criterionId: string, subFactorId: string, score: number) => void;
  /** Whether all inputs are disabled (e.g., read-only view). */
  disabled?: boolean;
  /**
   * Per-criterion mainScores from all OTHER projects' latest evaluations.
   * Used to render anti-anchoring micro-histograms in criterion headers.
   * Key = criterionId, value = array of criterion scores (0-10).
   */
  portfolioScores?: Record<string, number[]>;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * PRISM scoring form — 7 criteria as expandable accordion sections.
 * Each sub-factor uses ScoreButtonGroup (discrete buttons, NOT sliders).
 * First criterion is expanded by default.
 *
 * @see Cooper, R.G. (2025). "Predicting New-Product Success." RTM, 68(4).
 */
export function PrismScoringForm({
  calculations,
  scores,
  onScoreChange,
  disabled = false,
  portfolioScores = {},
}: PrismScoringFormProps) {
  const [openSections, setOpenSections] = useState<string[]>([PRISM_CRITERIA[0]!.id]);

  const toggleSection = useCallback((criterionId: string) => {
    setOpenSections((current) =>
      current.includes(criterionId)
        ? current.filter((id) => id !== criterionId)
        : [...current, criterionId],
    );
  }, []);

  return (
    <div className="space-y-3">
      {/* Total PRISM Score — prominent display */}
      <Card className="border-navy-800/20 bg-navy-800/5 dark:border-amber-500/20 dark:bg-amber-500/5">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Total PRISM Score
            </p>
            {calculations.totalScore === null ? (
              <p className="text-lg font-semibold tabular-nums text-muted-foreground">
                {calculations.scoredCriteria} of 7 scored
              </p>
            ) : (
              <p className="tabular-nums">
                <span className="text-5xl font-black text-navy-800 dark:text-slate-100">
                  {calculations.totalScore.toFixed(1)}
                </span>
                <span className="ml-1 text-lg font-normal text-muted-foreground">/ 100</span>
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 7 criteria accordion sections */}
      {PRISM_CRITERIA.map((criterion) => (
        <CriterionAccordion
          key={criterion.id}
          criterion={criterion}
          isOpen={openSections.includes(criterion.id)}
          criterionScore={calculations.mainScores[criterion.id]}
          scores={scores}
          onToggle={toggleSection}
          onScoreChange={onScoreChange}
          disabled={disabled}
          portfolioCriterionScores={portfolioScores[criterion.id] ?? []}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// CriterionAccordion — one expandable section per criterion
// ---------------------------------------------------------------------------

interface CriterionAccordionProps {
  criterion: CriterionDefinition;
  isOpen: boolean;
  /** Undefined until every sub-factor has a human score. */
  criterionScore: number | undefined;
  scores: Record<string, number | null>;
  onToggle: (criterionId: string) => void;
  onScoreChange: (criterionId: string, subFactorId: string, score: number) => void;
  disabled: boolean;
  portfolioCriterionScores: number[];
}

function CriterionAccordion({
  criterion,
  isOpen,
  criterionScore,
  scores,
  onToggle,
  onScoreChange,
  disabled,
  portfolioCriterionScores,
}: CriterionAccordionProps) {
  return (
    <Card className="border-border/60 shadow-sm">
      <button
        type="button"
        onClick={() => onToggle(criterion.id)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={isOpen}
      >
        <div>
          <p className="font-semibold">{criterion.name}</p>
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
            Weight {(criterion.weight * 10).toFixed(0)}%
          </p>
        </div>
        <div className="flex items-center gap-3">
          {portfolioCriterionScores.length > 0 && (
            <MicroHistogram scores={portfolioCriterionScores} currentScore={criterionScore} />
          )}
          <span className="rounded-lg bg-primary/10 px-3 py-1 text-sm font-bold tabular-nums text-primary">
            {criterionScore === undefined ? NO_VALUE : criterionScore.toFixed(1)}
          </span>
          <ChevronDown
            className={cn('h-4 w-4 transition-transform', isOpen && 'rotate-180')}
            aria-hidden="true"
          />
        </div>
      </button>

      {isOpen ? (
        <CardContent className="space-y-4 pt-0">
          {criterion.subFactors.map((subFactor) => (
            <SubFactorInput
              key={subFactor.id}
              criterionId={criterion.id}
              subFactorId={subFactor.id}
              name={subFactor.name}
              lowGuidance={subFactor.lowGuidance}
              highGuidance={subFactor.highGuidance}
              weight={subFactor.weight}
              value={scores[subFactor.id] ?? null}
              onScoreChange={onScoreChange}
              disabled={disabled}
            />
          ))}
        </CardContent>
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// SubFactorInput — discrete button group per sub-factor
// ---------------------------------------------------------------------------

interface SubFactorInputProps {
  criterionId: string;
  subFactorId: string;
  name: string;
  lowGuidance: string;
  highGuidance: string;
  weight: number;
  value: number | null;
  onScoreChange: (criterionId: string, subFactorId: string, score: number) => void;
  disabled: boolean;
}

function SubFactorInput({
  criterionId,
  subFactorId,
  name,
  lowGuidance,
  highGuidance,
  weight,
  value,
  onScoreChange,
  disabled,
}: SubFactorInputProps) {
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-medium">{name}</p>
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs text-xs">
                  <p>
                    <span className="font-semibold">Low (1-3):</span> {lowGuidance}
                  </p>
                  <p className="mt-1">
                    <span className="font-semibold">High (8-10):</span> {highGuidance}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <p className="text-xs text-muted-foreground">
            Sub-weight: {weight.toFixed(1)}
          </p>
        </div>
      </div>

      <ScoreButtonGroup
        value={value}
        onChange={(score) => onScoreChange(criterionId, subFactorId, score)}
        label={`${name} score`}
        disabled={disabled}
      />

      <div className="flex justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        <span>{lowGuidance}</span>
        <span>{highGuidance}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// MicroHistogram — anti-anchoring score distribution spark chart
// ---------------------------------------------------------------------------

/**
 * Tiny inline SVG histogram showing how other portfolio projects scored on
 * this criterion. Reduces anchoring bias by surfacing portfolio context
 * before the scorer commits to a number.
 *
 * Dark Horse anti-anchoring principle: show the distribution, not just the mean.
 */
function MicroHistogram({ scores, currentScore }: { scores: number[]; currentScore: number | undefined }) {
  const bins = Array.from({ length: 10 }, (_, i) => scores.filter((s) => Math.round(s) === i + 1).length);
  const max = Math.max(...bins, 1);
  const current = currentScore === undefined ? -1 : Math.round(currentScore) - 1;
  const label = `Other projects: ${bins
    .flatMap((count, i) => (count > 0 ? [`${count} at ${i + 1}`] : []))
    .join(', ')}`;
  return (
    <svg width={60} height={23} className="inline-block ml-2 shrink-0" role="img" aria-label={label}>
      {bins.map((count, i) =>
        count > 0 ? (
          <rect
            key={i}
            x={i * 6}
            y={20 - (count / max) * 18}
            width={4}
            height={(count / max) * 18}
            fill={i === current ? 'var(--viz-emphasis)' : 'var(--viz-context)'}
            rx={1}
          />
        ) : null,
      )}
      {/* This project's score, marked even when no other project shares it. */}
      {current >= 0 && current < 10 && (
        <line x1={current * 6} x2={current * 6 + 4} y1={22} y2={22} stroke="var(--viz-emphasis)" strokeWidth={2} />
      )}
    </svg>
  );
}
