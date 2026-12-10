'use client';

import { AlertTriangle } from 'lucide-react';
import type { JuryCriterionGap } from '@/modules/prism/model/ai-jury';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';

const CRITERION_NAMES: Record<string, string> = Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, c.name]));

const SIGNED = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero', minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Each criterion the team scored, against the AI jury's consensus (P-03). */
export function DebateZonePanel({ gaps }: { gaps: JuryCriterionGap[] }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {gaps.map(({ criterionId, team, consensus, gap, flagged }) => {
          const name = CRITERION_NAMES[criterionId] ?? criterionId;
          return (
            <div
              key={criterionId}
              role="group"
              aria-label={name}
              className={
                flagged
                  ? 'border-l-4 border-l-warm-rose-600 pl-3 py-1'
                  : 'border-l-4 border-l-transparent pl-3 py-1'
              }
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-medium w-48 shrink-0">{name}</span>
                {flagged && (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-warm-rose-600" aria-hidden="true" />
                    <span className="text-xs text-warm-rose-600">High disagreement</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 flex-1">
                  <span className="text-xs text-muted-foreground w-12 shrink-0">Team</span>
                  <div className="flex-1 bg-muted rounded-sm h-5">
                    <div className="h-5 rounded-sm bg-navy-800" style={{ width: `${(team / 10) * 100}%` }} />
                  </div>
                  <span className="text-xs w-8 text-right tabular-nums">{team.toFixed(1)}</span>
                </div>
                <div className="flex items-center gap-1 flex-1">
                  <span className="text-xs text-muted-foreground w-20 shrink-0">AI consensus</span>
                  <div className="flex-1 bg-muted rounded-sm h-5">
                    <div className="h-5 rounded-sm bg-warm-amber-500" style={{ width: `${(consensus / 10) * 100}%` }} />
                  </div>
                  <span className="text-xs w-8 text-right tabular-nums">{consensus.toFixed(1)}</span>
                </div>
                <span className="text-xs text-muted-foreground w-16 shrink-0 text-right tabular-nums">
                  Gap {SIGNED.format(gap)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground italic">
        Note: The 1.5-point divergence threshold is a UX design choice for surfacing discussion topics, not a statistically derived parameter.
      </p>
    </div>
  );
}
