import { AlertTriangle, CalendarX, CircleHelp, CircleX, CirclePause, Flag, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import type { AgendaItem } from '@/modules/gates/model/gate-monitor';
import { PRISM_GATE_CUTOFF, PS_PRISM_LABEL } from '@/modules/prism/model';
import { SPARK_POSITIVE } from '@/modules/strategy/model';
import { Term, TermText } from '@/shared/components/Term';
import { STATUS_TONE, type StatusTone } from '@/shared/components/status-tone';
import { formatDate } from '@/shared/lib/format-utils';
import { cn } from '@/shared/lib/utils';

const LOOK: Record<AgendaItem['kind'], { Icon: LucideIcon; tone: StatusTone }> = {
  'red-flag': { Icon: Flag, tone: 'danger' },
  'ecv-negative': { Icon: TrendingDown, tone: 'warning' },
  'ecv-drop': { Icon: TrendingDown, tone: 'warning' },
  'pi-drop': { Icon: TrendingDown, tone: 'warning' },
  'ps-drop': { Icon: TrendingDown, tone: 'warning' },
  'stage-over-estimate': { Icon: TrendingUp, tone: 'warning' },
  'score-below': { Icon: TrendingDown, tone: 'warning' },
  'spark-below': { Icon: TrendingDown, tone: 'warning' },
  'next-gate-date-passed': { Icon: CalendarX, tone: 'warning' },
  'gate-date-passed': { Icon: CalendarX, tone: 'warning' },
  'conditions-overdue': { Icon: AlertTriangle, tone: 'danger' },
  'hold-age': { Icon: CirclePause, tone: 'warning' },
  'mrl-lag': { Icon: AlertTriangle, tone: 'warning' },
  'assumptions-wrong': { Icon: CircleX, tone: 'warning' },
  budget: { Icon: TrendingUp, tone: 'danger' },
  'costs-not-entered': { Icon: AlertTriangle, tone: 'warning' },
  'trials-failed': { Icon: CircleX, tone: 'danger' },
  'assumptions-untested': { Icon: CircleHelp, tone: 'neutral' },
};

const UNDER_PLAN = { Icon: TrendingDown, tone: 'neutral' } as const;

const downFromPlan = (metric: string, { change, spentCounted }: { change: number; spentCounted: boolean }) =>
  `${metric} down ${Math.round(-change * 100)}% from plan${spentCounted ? ', counting money spent' : ''}`;

function itemText(item: AgendaItem): string {
  switch (item.kind) {
    case 'red-flag':
      return 'Red flag';
    case 'ecv-negative':
      return 'ECV is negative';
    case 'ecv-drop':
      return downFromPlan('ECV', item);
    case 'pi-drop':
      return downFromPlan('PI', item);
    case 'ps-drop':
      return `${PS_PRISM_LABEL} down ${Math.round(-item.change * 100)} points from plan`;
    case 'stage-over-estimate':
      return `${item.stage} is over its estimate`;
    case 'score-below':
      return `PRISM score ${item.score.toFixed(1)}, below ${PRISM_GATE_CUTOFF}`;
    case 'spark-below':
      return `SPARK score ${item.score.toFixed(1)}, below ${SPARK_POSITIVE}`;
    case 'next-gate-date-passed':
      return 'Next gate review date passed';
    case 'gate-date-passed':
      return `Gate ${item.gate} date passed`;
    case 'conditions-overdue':
      return `${item.count} ${item.count === 1 ? 'condition' : 'conditions'} overdue`;
    case 'hold-age':
      return `On hold since ${formatDate(item.since)}`;
    case 'mrl-lag':
      return `MRL lags TRL by ${item.lag}`;
    case 'budget':
      return `${item.stages} ${Math.abs(item.percent).toFixed(1)}% ${item.percent > 0 ? 'over' : 'under'} plan`;
    case 'costs-not-entered':
      return item.missing;
    case 'trials-failed':
      return `${item.count} failed ${item.count === 1 ? 'trial' : 'trials'}, no pass since`;
    case 'assumptions-wrong':
      return `${item.count} ${item.count === 1 ? 'assumption' : 'assumptions'} proved wrong`;
    case 'assumptions-untested':
      return `${item.count} ${item.count === 1 ? 'assumption' : 'assumptions'} due by this gate untested`;
  }
}

/** Why a project is on the agenda, a line each: the gate monitor's signals and, for a meeting, the budget and failed trials. */
export function SignalList({ items, label, className }: { items: readonly AgendaItem[]; label: string; className?: string }) {
  return (
    // Paper has no hover, so a term prints as plain words.
    <ul aria-label={label} className={cn('flex flex-col gap-1 text-sm print:[&_button]:no-underline', className)}>
      {items.map((item) => {
        const { Icon, tone } = item.kind === 'budget' && item.percent < 0 ? UNDER_PLAN : LOOK[item.kind];
        return (
          <li key={item.kind} className="flex items-start gap-1.5">
            <Icon className={cn('mt-[3px] h-3.5 w-3.5 shrink-0', STATUS_TONE[tone].text)} aria-hidden="true" />
            <span>{item.kind === 'red-flag' ? <Term id="Red flag" /> : <TermText>{itemText(item)}</TermText>}</span>
          </li>
        );
      })}
    </ul>
  );
}
