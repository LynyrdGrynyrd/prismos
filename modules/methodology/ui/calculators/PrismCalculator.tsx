'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Button } from '@/shared/ui/button';
import { ScoreAnchors } from '@/shared/components/ScoreAnchors';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { cn } from '@/shared/lib/utils';
import {
  DEFAULT_PS_MODEL,
  PRISM_CRITERIA,
  PS_DISCLAIMER,
  PS_PRISM_LABEL,
  calculateAllPrism,
  formatPs,
} from '@/modules/prism/model';
import { copyToClipboard } from '@/shared/lib/clipboard';
import { getPsTone } from '@/modules/prism/ui/PsDisplay';
import { isPrismComplete } from '@/modules/projects/model';

/** Every sub-factor starts at 5: a what-if tool that is always 7 of 7 scored, so P-02 does not apply. */
const DEFAULT_SCORE = 5;
const WHAT_IF = 'what-if';

/** Initialize all 20 sub-factor scores to DEFAULT_SCORE. */
function initScores(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const criterion of PRISM_CRITERIA) {
    for (const sf of criterion.subFactors) {
      out[sf.id] = DEFAULT_SCORE;
    }
  }
  return out;
}

export function PrismCalculator() {
  const [scores, setScores] = useState<Record<string, number>>(initScores);

  // One what-if rater through the scorecard's own model, so the calculator's math is the app's.
  const calculations = useMemo(
    () =>
      calculateAllPrism(
        {
          raters: [{ id: WHAT_IF, name: 'What-if', type: 'human' }],
          raterScores: [
            {
              raterId: WHAT_IF,
              criterionScores: PRISM_CRITERIA.map((criterion) => ({
                criterionId: criterion.id,
                subFactorScores: criterion.subFactors.map((sf) => ({ subFactorId: sf.id, score: scores[sf.id] ?? DEFAULT_SCORE })),
              })),
            },
          ],
        },
        DEFAULT_PS_MODEL,
      ),
    [scores],
  );
  // Every sub-factor always holds a score; a gap means the build-up above no longer matches the criteria.
  if (!isPrismComplete(calculations)) throw new Error('The PRISM calculator left a sub-factor unscored.');
  const { mainScores, totalScore: total, ps } = calculations;
  const tone = getPsTone(Math.round(ps));

  function setScore(sfId: string, value: number) {
    setScores((prev) => ({ ...prev, [sfId]: value }));
  }

  async function handleCopy() {
    const lines: string[] = [];
    for (const criterion of PRISM_CRITERIA) {
      lines.push(`${criterion.name} (Weight: ${criterion.weight}): ${(mainScores[criterion.id] ?? 0).toFixed(2)}`);
      for (const sf of criterion.subFactors) {
        lines.push(`  ${sf.name} (Sub-weight: ${sf.weight}): ${scores[sf.id] ?? DEFAULT_SCORE}`);
      }
    }
    lines.push('');
    lines.push(`Total PRISM Score: ${total.toFixed(1)} / 100`);
    lines.push(`${PS_PRISM_LABEL}: ${formatPs(ps)}`);
    lines.push(PS_DISCLAIMER);
    if (await copyToClipboard(lines.join('\n'))) toast.success('Scores copied.');
    else toast.error('Could not copy the scores.');
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Summary */}
      <div className="flex flex-col gap-1">
        {/* Announced as it changes with a score (C-32). */}
        <div aria-live="polite" className="flex flex-col gap-1">
          <p className="text-3xl font-bold text-foreground">
            Total PRISM Score: {total.toFixed(1)} / 100
          </p>
          <p className={cn('flex flex-wrap items-center gap-x-2 text-xl font-semibold', tone.color)}>
            <tone.Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>
              {PS_PRISM_LABEL}: {formatPs(ps)}
            </span>
            <span className="text-sm font-medium">{tone.label}</span>
          </p>
        </div>
        <p className="text-xs text-muted-foreground">{PS_DISCLAIMER}</p>
      </div>

      {/* Accordion — one section per criterion */}
      <Accordion type="multiple" className="flex flex-col gap-2">
        {PRISM_CRITERIA.map((criterion) => (
          <AccordionItem key={criterion.id} value={criterion.id} className="rounded-md border border-border">
            <AccordionTrigger className="rounded-md px-4 py-3 hover:bg-muted/50 hover:no-underline data-[state=open]:bg-muted/50">
              <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-left">
                <span className="flex-1 font-semibold text-foreground">{criterion.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">Weight: {criterion.weight}</span>
                <span className="shrink-0 text-right text-sm font-medium tabular-nums text-foreground">
                  Score: {(mainScores[criterion.id] ?? 0).toFixed(2)}
                </span>
              </div>
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-4 px-4 pb-4 pt-2">
              {criterion.subFactors.map((sf) => (
                <div key={sf.id} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">{sf.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">Sub-weight: {sf.weight}</span>
                  </div>
                  <ScoreButtonGroup
                    value={scores[sf.id] ?? DEFAULT_SCORE}
                    onChange={(score) => setScore(sf.id, score)}
                    label={`${sf.name} score`}
                  />
                  <ScoreAnchors low={sf.lowGuidance} high={sf.highGuidance} />
                </div>
              ))}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      {/* Actions */}
      <div className="border-t border-border pt-4">
        <Button variant="outline" size="sm" className="print:hidden" onClick={handleCopy}>
          Copy All Scores
        </Button>
      </div>
    </div>
  );
}
