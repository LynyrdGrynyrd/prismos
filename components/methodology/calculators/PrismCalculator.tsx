'use client';

import { useMemo, useState } from 'react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { PRISM_CRITERIA } from '@/types/prism-criteria';
import { calculatePs } from '@/lib/prism-calculator';
import { DEFAULT_PS_MODEL } from '@/data/constants';
import { formatPercent } from '@/lib/format-utils';

const DEFAULT_SCORE = 5;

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

/** Weighted average of sub-factor scores for one criterion (result 0-10). */
function computeCriterionScore(scores: Record<string, number>, criterionId: string): number {
  const criterion = PRISM_CRITERIA.find((c) => c.id === criterionId);
  if (!criterion) return 0;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const sf of criterion.subFactors) {
    weightedSum += (scores[sf.id] ?? DEFAULT_SCORE) * sf.weight;
    totalWeight += sf.weight;
  }
  return totalWeight === 0 ? 0 : weightedSum / totalWeight;
}

const SCORE_BUTTONS = Array.from({ length: 10 }, (_, i) => i + 1);

export function PrismCalculator() {
  const [scores, setScores] = useState<Record<string, number>>(initScores);

  const { criterionScores, total, ps } = useMemo(() => {
    const criterionScores: Record<string, number> = {};
    let total = 0;
    for (const criterion of PRISM_CRITERIA) {
      const cs = computeCriterionScore(scores, criterion.id);
      criterionScores[criterion.id] = cs;
      total += cs * criterion.weight;
    }
    const clamped = Math.max(0, Math.min(100, total));
    return { criterionScores, total: clamped, ps: calculatePs(clamped, DEFAULT_PS_MODEL) };
  }, [scores]);

  const psColor =
    ps > 60 ? 'text-green-700' : ps >= 40 ? 'text-amber-600' : 'text-red-600';

  function setScore(sfId: string, value: number) {
    setScores((prev) => ({ ...prev, [sfId]: value }));
  }

  async function handleCopy() {
    const lines: string[] = [];
    for (const criterion of PRISM_CRITERIA) {
      lines.push(`${criterion.name} (Weight: ${criterion.weight}): ${(criterionScores[criterion.id] ?? 0).toFixed(2)}`);
      for (const sf of criterion.subFactors) {
        lines.push(`  ${sf.name} (Sub-weight: ${sf.weight}): ${scores[sf.id] ?? DEFAULT_SCORE}`);
      }
    }
    lines.push('');
    lines.push(`Total PRISM Score: ${total.toFixed(1)} / 100`);
    lines.push(`Ps: ${formatPercent(ps)}`);
    await navigator.clipboard.writeText(lines.join('\n'));
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm space-y-6">
      {/* Summary */}
      <div className="space-y-1">
        <p className="text-3xl font-bold text-[#1e3a5f]">
          Total PRISM Score: {total.toFixed(1)} / 100
        </p>
        <p className={`text-xl font-semibold ${psColor}`}>
          Ps: {formatPercent(ps)}
        </p>
        <p className="text-xs text-slate-500">
          Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed.
        </p>
      </div>

      {/* Accordion — one section per criterion */}
      <Accordion type="multiple" className="space-y-2">
        {PRISM_CRITERIA.map((criterion) => {
          const cs = criterionScores[criterion.id] ?? 0;
          return (
            <AccordionItem
              key={criterion.id}
              value={criterion.id}
              className="border border-slate-200 rounded-md overflow-hidden"
            >
              <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-slate-50 [&[data-state=open]]:bg-slate-50">
                <div className="flex items-center gap-3 w-full text-left">
                  <span className="font-semibold text-slate-900 flex-1">{criterion.name}</span>
                  <span className="text-xs text-slate-500 shrink-0">
                    Weight: {criterion.weight}
                  </span>
                  <span className="text-sm font-medium text-slate-700 shrink-0 w-16 text-right">
                    Score: {cs.toFixed(2)}
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 pt-2 space-y-4">
                {criterion.subFactors.map((sf) => {
                  const current = scores[sf.id] ?? DEFAULT_SCORE;
                  return (
                    <div key={sf.id} className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-800">{sf.name}</span>
                        <span className="text-xs text-slate-500 shrink-0">
                          Sub-weight: {sf.weight}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-slate-400 w-32 shrink-0 leading-tight">
                          {sf.lowGuidance}
                        </span>
                        <div className="flex gap-0.5 flex-1 justify-center flex-wrap">
                          {SCORE_BUTTONS.map((n) => (
                            <button
                              key={n}
                              onClick={() => setScore(sf.id, n)}
                              aria-label={`Score ${n} for ${sf.name}`}
                              className={[
                                'w-8 h-8 text-sm rounded border font-medium transition-colors shrink-0',
                                current === n
                                  ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                                  : 'bg-white text-slate-700 border-slate-300 hover:border-[#1e3a5f] hover:text-[#1e3a5f]',
                              ].join(' ')}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                        <span className="text-xs text-slate-400 w-32 shrink-0 text-right leading-tight">
                          {sf.highGuidance}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>

      {/* Actions */}
      <div className="pt-2 border-t border-slate-100">
        <Button variant="outline" size="sm" onClick={handleCopy}>
          Copy All Scores
        </Button>
      </div>
    </div>
  );
}
