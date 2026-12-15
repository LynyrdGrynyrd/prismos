'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { finalReviewVerdicts, launchedOutcomeCounts } from '@/modules/gates/model';
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group';
import { Label } from '@/shared/ui/label';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { NO_VALUE, formatPercent } from '@/shared/lib/format-utils';
import {
  LAUNCHED_SUCCESS_RATES,
  LEVERAGE,
  LEVERAGE_LEVELS,
  PC_TABLE_TITLE,
  PRODUCT_ADVANTAGE,
  PRODUCT_ADVANTAGE_LEVELS,
  PT_TABLE_TITLE,
  TECH_ANCHOR_SCORES,
  TECH_FACTORS,
  calculateTechProbability,
  commercialProbabilityFromTable,
  developmentProbability,
  type LeverageLevel,
  type ProductAdvantageLevel,
  type TechFactorKey,
} from '@/modules/financials/model';

const percentText = (fraction: number | null) => (fraction === null ? NO_VALUE : formatPercent(fraction * 100));

/** One of Table 1's two choices: a radio group of its levels, each with Cooper's bullets. */
function LevelChoice<T extends string>({ label, levels, options, value, onChange }: {
  label: string;
  levels: readonly T[];
  options: Record<T, { label: string; bullets: readonly string[] }>;
  value: T | null;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <p id={id} className="text-sm font-medium">{label}</p>
      <RadioGroup aria-labelledby={id} value={value ?? ''} onValueChange={(next) => onChange(next as T)} className="grid gap-3">
        {levels.map((level) => (
          <div key={level} className="flex items-start gap-2">
            <RadioGroupItem value={level} id={`${id}-${level}`} aria-describedby={`${id}-${level}-text`} className="mt-0.5" />
            <div>
              <Label htmlFor={`${id}-${level}`}>{options[level].label}</Label>
              <ul id={`${id}-${level}-text`} className="list-disc pl-4 text-xs text-muted-foreground">
                {options[level].bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            </div>
          </div>
        ))}
      </RadioGroup>
    </div>
  );
}

export interface PcChoice {
  advantage: ProductAdvantageLevel | null;
  leverage: LeverageLevel | null;
}

/** Pc (0-1) for a choice, or null until both levels are chosen. */
export function pcOf({ advantage, leverage }: PcChoice): number | null {
  return advantage && leverage ? commercialProbabilityFromTable(advantage, leverage) : null;
}

/** Below 30 resolved projects a success rate is ±0.17 or wider, so the portfolio's row gives counts only (report 32). */
const PORTFOLIO_PERCENT_MIN = 30;

/**
 * Launched products that succeeded: this portfolio's Final post-launch reviews, then the published
 * rates. Callers place it above Table 1, apart from Cooper's own table.
 */
export function LaunchedSuccessTable() {
  const id = useId();
  const { isHydrated, projects, reviews, isPostLaunchReviewsHydrated, loadPostLaunchReviews } = useStore(
    useShallow((s) => ({
      isHydrated: s.isHydrated,
      projects: s.prismProjects,
      reviews: s.postLaunchReviews,
      isPostLaunchReviewsHydrated: s.isPostLaunchReviewsHydrated,
      loadPostLaunchReviews: s.loadPostLaunchReviews,
    })),
  );

  // The calculator page renders before the store loads, and the data layer is ready only then.
  useEffect(() => {
    if (isHydrated && !isPostLaunchReviewsHydrated) void loadPostLaunchReviews();
  }, [isHydrated, isPostLaunchReviewsHydrated, loadPostLaunchReviews]);

  const { succeeded, resolved } = useMemo(
    () => launchedOutcomeCounts(projects, finalReviewVerdicts(reviews)),
    [projects, reviews],
  );
  // No count until the reviews are in: before, it would be stated as fact.
  const portfolio = !isHydrated || !isPostLaunchReviewsHydrated || resolved === 0
    ? NO_VALUE
    : `${succeeded} of ${resolved}${resolved >= PORTFOLIO_PERCENT_MIN ? ` (${formatPercent((succeeded / resolved) * 100, 0)})` : ''}`;
  const rows = [
    { label: 'This portfolio', value: portfolio, source: 'Final post-launch reviews' },
    ...LAUNCHED_SUCCESS_RATES.map(({ label, rate, source }) => ({ label, value: formatPercent(rate * 100, 0), source })),
  ];

  return (
    <div className="flex flex-col gap-2">
      <p id={id} className="text-sm font-medium">Launched products that succeeded</p>
      <table aria-labelledby={id} className="w-full text-left text-xs">
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className="pb-1 pr-3 font-normal">Group</th>
            <th scope="col" className="pb-1 pr-3 font-normal">Succeeded</th>
            <th scope="col" className="pb-1 font-normal">Source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t align-top">
              <th scope="row" className="py-1 pr-3 font-normal">{row.label}</th>
              <td className="py-1 pr-3 font-semibold tabular-nums">{row.value}</td>
              <td className="py-1 text-muted-foreground">{row.source}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Cooper's Table 1 as two choices, and the Pc they give. */
export function PcEstimate({ choice, onChange }: { choice: PcChoice; onChange: (choice: PcChoice) => void }) {
  return (
    <div className="space-y-4">
      <LevelChoice
        label="Product Advantage"
        levels={PRODUCT_ADVANTAGE_LEVELS}
        options={PRODUCT_ADVANTAGE}
        value={choice.advantage}
        onChange={(advantage) => onChange({ ...choice, advantage })}
      />
      <LevelChoice
        label="Resource Leverage & Newness to Firm"
        levels={LEVERAGE_LEVELS}
        options={LEVERAGE}
        value={choice.leverage}
        onChange={(leverage) => onChange({ ...choice, leverage })}
      />
      <p aria-live="polite" className="text-sm">
        Pc <span className="font-semibold tabular-nums">{percentText(pcOf(choice))}</span>
      </p>
    </div>
  );
}

export type TechScores = Partial<Record<TechFactorKey, number>>;

/** Pt (0-1) from Table 2, or null until all four factors are scored. */
export function ptOf(scores: TechScores): number | null {
  const { techGap, complexity, skillBase, peopleAndFacilities } = scores;
  if (techGap === undefined || complexity === undefined || skillBase === undefined || peopleAndFacilities === undefined) return null;
  return calculateTechProbability({ techGap, complexity, skillBase, peopleAndFacilities }) / 100;
}

/** Pv (0-1) typed as a percent, or null when it is not one from 0 to 100. */
export function pvOf(text: string): number | null {
  const percent = text.trim() === '' ? Number.NaN : Number(text);
  return percent >= 0 && percent <= 100 ? percent / 100 : null;
}

/** Cooper's Table 2: four factors scored 1-10, then Pt, and Pd = Pt / Pv for the Pv typed. */
export function PtEstimate({ scores, onScore, pvText, onPvText }: {
  scores: TechScores;
  onScore: (key: TechFactorKey, score: number) => void;
  pvText: string;
  onPvText: (text: string) => void;
}) {
  const pvId = useId();
  const pt = ptOf(scores);
  const pv = pvOf(pvText);
  const pd = pt === null || pv === null ? null : developmentProbability(pt, pv);
  return (
    <div className="space-y-5">
      {TECH_FACTORS.map((factor) => (
        <div key={factor.key} className="space-y-2">
          <p className="text-sm font-medium">{factor.name}</p>
          <ScoreButtonGroup value={scores[factor.key] ?? null} onChange={(score) => onScore(factor.key, score)} label={factor.name} />
          {/* Cooper's descriptors at 1, 4, 7 and 10; scores between them are the team's judgement. */}
          <dl className="grid gap-x-3 gap-y-1 text-xs text-muted-foreground sm:grid-cols-4">
            {TECH_ANCHOR_SCORES.map((score, index) => (
              <div key={score}>
                <dt className="font-medium text-foreground tabular-nums">{score}</dt>
                <dd>{factor.anchors[index]}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <div className="space-y-1.5">
        <Label htmlFor={pvId}>Pv (validation success, %)</Label>
        <Input
          id={pvId}
          type="number"
          min={0}
          max={100}
          step="any"
          className="w-32"
          value={pvText}
          onChange={(event) => onPvText(event.target.value)}
          aria-invalid={pvText !== '' && pv === null ? true : undefined}
        />
      </div>
      <dl aria-live="polite" className="grid grid-cols-2 gap-2 text-sm sm:w-80">
        <dt>Pt</dt>
        <dd className="font-semibold tabular-nums">{percentText(pt)}</dd>
        <dt>Pd = Pt ÷ Pv</dt>
        <dd className="font-semibold tabular-nums">{percentText(pd)}</dd>
      </dl>
      {pt !== null && pv !== null && pd === null && (
        <p role="alert" className="text-sm text-destructive">Pv must be at least Pt ({percentText(pt)}).</p>
      )}
    </div>
  );
}

/** A stored fraction as the percent a field shows (0.8 → "80"). */
const percentField = (fraction: number) => String(Math.round(fraction * 10000) / 100);

/** Estimate Pc from Table 1 and use it on the project. */
export function EstimatePcDialog({ open, onOpenChange, onUse }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUse: (pc: number) => void;
}) {
  const [choice, setChoice] = useState<PcChoice>({ advantage: null, leverage: null });
  const pc = pcOf(choice);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Table 1's 21 bullets run past a phone's height: the dialog scrolls, as Estimate Pt's does. */}
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Estimate Pc</DialogTitle>
          <DialogDescription>Cooper (2023), {PC_TABLE_TITLE}</DialogDescription>
        </DialogHeader>
        <LaunchedSuccessTable />
        <PcEstimate choice={choice} onChange={setChoice} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={pc === null}
            onClick={() => {
              if (pc === null) return;
              onUse(pc);
              onOpenChange(false);
            }}
          >
            {pc === null ? 'Use Pc' : `Use ${percentText(pc)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Estimate Pt from Table 2 and use the Pd and Pv it gives on the project. */
export function EstimatePtDialog({ open, onOpenChange, pv, onUse }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The project's Pv (0-1), where the Pv field starts. */
  pv: number;
  onUse: (probabilities: { pd: number; pv: number }) => void;
}) {
  const [scores, setScores] = useState<TechScores>({});
  const [pvText, setPvText] = useState(() => percentField(pv));
  const pt = ptOf(scores);
  const pvValue = pvOf(pvText);
  const pd = pt === null || pvValue === null ? null : developmentProbability(pt, pvValue);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Estimate Pt</DialogTitle>
          <DialogDescription>Cooper (2023), {PT_TABLE_TITLE}</DialogDescription>
        </DialogHeader>
        <PtEstimate scores={scores} onScore={(key, score) => setScores({ ...scores, [key]: score })} pvText={pvText} onPvText={setPvText} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={pd === null}
            onClick={() => {
              if (pd === null || pvValue === null) return;
              onUse({ pd, pv: pvValue });
              onOpenChange(false);
            }}
          >
            Use Pd and Pv
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
