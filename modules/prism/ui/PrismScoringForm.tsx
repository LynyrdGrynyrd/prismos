'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, EyeOff, History } from 'lucide-react';
import { Card, CardContent } from '@/shared/ui/card';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { ScoreAnchors } from '@/shared/components/ScoreAnchors';
import { cn } from '@/shared/lib/utils';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import type { CriterionDefinition } from '@/modules/prism/model/prism-criteria';
import type { PrismCalculations } from '@/modules/projects/model';
import { NO_VALUE, formatDate } from '@/shared/lib/format-utils';
import { StatusBadge } from '@/shared/components/StatusBadge';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface PrismScoringFormProps {
  /** Whose card this is; it stays on screen while the card scrolls. */
  raterName: string;
  /** This rater's own criterion scores and total, never the team's. */
  calculations: PrismCalculations;
  /** The team's total beside this rater's; null while there is none to show. */
  teamTotal?: number | null;
  /** What waits: this card until the reader's own is complete, or the team's score until this card is. */
  hidden?: 'card' | 'team' | null;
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
  /** When the scores answer the sub-factor wording before Cooper's: the evaluation's last change. */
  earlierWordingUpdatedAt?: string;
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
  raterName,
  calculations,
  teamTotal = null,
  hidden = null,
  scores,
  onScoreChange,
  disabled = false,
  portfolioScores = {},
  earlierWordingUpdatedAt,
}: PrismScoringFormProps) {
  const [openSections, setOpenSections] = useState<string[]>([PRISM_CRITERIA[0]!.id]);

  const toggleSection = useCallback((criterionId: string) => {
    setOpenSections((current) =>
      current.includes(criterionId)
        ? current.filter((id) => id !== criterionId)
        : [...current, criterionId],
    );
  }, []);

  const { totalScore, scoredCriteria } = calculations;

  return (
    // Focus scrolls clear of the sticky total.
    <section aria-label={`${raterName}’s PRISM card`} className="flex flex-col gap-3 [&_button]:scroll-mt-32">
      {/* Whose card it is and its total stay in view, on a screen tall enough to spare the room. */}
      <Card data-tour="prism-score" className="z-10 border-primary/20 bg-[color-mix(in_oklab,var(--color-primary)_5%,var(--color-card))] [@media_screen_and_(min-height:560px)]:sticky [@media_screen_and_(min-height:560px)]:top-0">
        <CardContent className="flex flex-col gap-1 p-3 sm:p-4">
          <div className="flex items-center justify-between gap-x-4">
            <div className="min-w-0">
              <p className="break-words font-semibold">{raterName}</p>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Total PRISM Score</p>
            </div>
            {totalScore === null ? (
              <p className="shrink-0 text-lg font-semibold tabular-nums text-muted-foreground">{scoredCriteria} of 7 scored</p>
            ) : (
              <p className="shrink-0 tabular-nums">
                <span className="text-3xl font-bold text-primary">{totalScore.toFixed(1)}</span>
                <span className="ml-1 text-sm text-muted-foreground">/ 100</span>
              </p>
            )}
          </div>
          {hidden && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {hidden === 'card' ? 'Scores hidden until your own card is complete' : 'Team score hidden until this card is complete'}
            </p>
          )}
          {teamTotal !== null && (
            <p className="flex items-center justify-between gap-4 text-sm">
              <span className="text-muted-foreground">Team</span>
              <span className="font-semibold tabular-nums">{teamTotal.toFixed(1)}</span>
            </p>
          )}
          {earlierWordingUpdatedAt && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <StatusBadge tone="neutral" icon={History}>Earlier wording</StatusBadge>
              <span>Updated {formatDate(earlierWordingUpdatedAt)}</span>
            </div>
          )}
        </CardContent>
      </Card>
      <TotalStatus
        key={raterName}
        text={`${raterName}: ${totalScore === null ? `${scoredCriteria} of 7 criteria scored` : `total ${totalScore.toFixed(1)} of 100`}`}
      />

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
    </section>
  );
}

/** How long the total rests before it is read out. */
const ANNOUNCE_AFTER_MS = 1_000;

/**
 * Reads the total out when it changes: once it has rested, so quick key presses are read as one change,
 * and not on arrival. Keyed by rater, so opening another card reads nothing.
 */
function TotalStatus({ text }: { text: string }) {
  const [initial] = useState(text);
  const [said, setSaid] = useState('');
  const last = said === '' ? initial : said;
  useEffect(() => {
    if (text === last) return;
    const timer = window.setTimeout(() => setSaid(text), ANNOUNCE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [text, last]);
  return (
    <p role="status" aria-label="Total PRISM score" className="sr-only">
      {said}
    </p>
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
  const distribution = portfolioCriterionScores.length > 0 ? otherProjects(portfolioCriterionScores) : null;
  return (
    <Card className="@container border-border/60 shadow-sm">
      <button
        type="button"
        onClick={() => onToggle(criterion.id)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        aria-expanded={isOpen}
      >
        <div>
          <p className="font-semibold">{criterion.name}</p>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Weight {(criterion.weight * 10).toFixed(0)}%
          </p>
        </div>
        <div className="flex items-center gap-3">
          {distribution && <MicroHistogram distribution={distribution} currentScore={criterionScore} />}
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
          {distribution && <p className="text-xs text-muted-foreground">{distribution.text}</p>}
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
          <p className="text-sm font-medium">{name}</p>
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

      <ScoreAnchors low={lowGuidance} high={highGuidance} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// MicroHistogram — anti-anchoring score distribution spark chart
// ---------------------------------------------------------------------------

/** How many other projects sit at each score, 1 to 10, as counts and in words. */
function otherProjects(scores: number[]): { bins: number[]; text: string } {
  const bins = Array.from({ length: 10 }, (_, i) => scores.filter((s) => Math.round(s) === i + 1).length);
  const parts = bins.flatMap((count, i) => (count > 0 ? [`${count} at ${i + 1}`] : []));
  return { bins, text: `Other projects: ${parts.join(', ')}` };
}

/**
 * Tiny inline SVG histogram showing how other portfolio projects scored on this criterion, under its
 * name. Reduces anchoring bias by surfacing portfolio context before the scorer commits to a number.
 * The open criterion says the same in words, which is all a narrow card or
 * enlarged text has room for; its title says it on hover.
 *
 * Dark Horse anti-anchoring principle: show the distribution, not just the mean.
 */
function MicroHistogram({ distribution: { bins, text }, currentScore }: { distribution: { bins: number[]; text: string }; currentScore: number | undefined }) {
  const max = Math.max(...bins);
  const current = currentScore === undefined ? -1 : Math.round(currentScore) - 1;
  return (
    <span className="hidden shrink-0 flex-col items-center gap-1 @md:flex">
      <span aria-hidden="true" className="text-xs text-muted-foreground">Other projects</span>
      <svg width={60} height={23} role="img" aria-label={text}>
        <title>{text}</title>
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
    </span>
  );
}
