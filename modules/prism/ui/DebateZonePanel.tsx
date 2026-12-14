'use client';

import { AlertTriangle } from 'lucide-react';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { JuryCriterionGap } from '@/modules/prism/model/ai-jury';
import { PRISM_CRITERIA } from '@/modules/prism/model/prism-criteria';
import { DEBATE_ZONE_THRESHOLD } from '@/modules/prism/model/ps-model';
import { formatSigned } from '@/shared/lib/format-utils';

const CRITERION_NAMES: Record<string, string> = Object.fromEntries(PRISM_CRITERIA.map((c) => [c.id, c.name]));

/** The finding: on how many criteria the team and the AI jury differ by more than the threshold. */
export function debateZoneTitle(gaps: readonly JuryCriterionGap[]): string {
  const flagged = gaps.filter((g) => g.flagged).length;
  if (flagged > 0) return `Team and AI Differ by Over ${DEBATE_ZONE_THRESHOLD} on ${flagged} of ${gaps.length} Criteria`;
  return gaps.length === 1
    ? `Team and AI Within ${DEBATE_ZONE_THRESHOLD} Points`
    : `Team and AI Within ${DEBATE_ZONE_THRESHOLD} Points on All ${gaps.length} Criteria`;
}

/** One bar from zero on the 0-10 criterion scale, labelled at its end. */
function ScoreBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex flex-1 items-center gap-1">
      <span className="w-20 shrink-0 text-xs text-muted-foreground">{label}</span>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          aria-hidden="true"
          className="h-5 shrink-0 rounded-r-sm [print-color-adjust:exact]"
          style={{ width: `calc((100% - 2.5rem) * ${value / 10})`, background: color }}
        />
        <span className="text-xs tabular-nums text-foreground">{value.toFixed(1)}</span>
      </div>
    </div>
  );
}

/**
 * Each criterion the team scored, against the AI jury's consensus (P-03). Bars start gray; a
 * criterion the title counts, split by more than the threshold, takes the emphasis color and a
 * labelled warning icon.
 */
export function DebateZonePanel({ gaps }: { gaps: JuryCriterionGap[] }) {
  const title = debateZoneTitle(gaps);
  return (
    <ChartFrame
      title={title}
      subtitle="Criterion score, out of 10"
      notes={`A gap of more than ${DEBATE_ZONE_THRESHOLD} points is flagged: a PrismOS convention for surfacing discussion topics, not a statistically derived parameter.`}
      table={{
        columns: [{ label: 'Criterion' }, { label: 'Team', numeric: true }, { label: 'AI consensus', numeric: true }, { label: 'Gap', numeric: true }],
        rows: gaps.map(({ criterionId, team, consensus, gap }) => [
          CRITERION_NAMES[criterionId] ?? criterionId,
          team.toFixed(1),
          consensus.toFixed(1),
          formatSigned(gap),
        ]),
      }}
    >
      <div role="group" aria-label={title} className="flex flex-col gap-2">
        {gaps.map(({ criterionId, team, consensus, gap, flagged }) => {
          const name = CRITERION_NAMES[criterionId] ?? criterionId;
          const color = flagged ? 'var(--viz-emphasis)' : 'var(--viz-context)';
          return (
            <div
              key={criterionId}
              role="group"
              aria-label={name}
              className={`border-l-4 py-1 pl-3 ${flagged ? 'border-l-[var(--viz-warning)] [print-color-adjust:exact]' : 'border-l-transparent'}`}
            >
              <div className="mb-1 flex items-center gap-2">
                <span className="w-48 shrink-0 text-sm font-medium">{name}</span>
                {flagged && (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-[var(--viz-warning)]" aria-hidden="true" />
                    <span className="text-xs text-foreground">High disagreement</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-3">
                <ScoreBar label="Team" value={team} color={color} />
                <ScoreBar label="AI consensus" value={consensus} color={color} />
                <span className="w-16 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  Gap {formatSigned(gap)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </ChartFrame>
  );
}
