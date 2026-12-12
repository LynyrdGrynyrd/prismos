import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { calculateOkrCoverage } from '@/modules/strategy/model/okr-coverage';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { PrismProject } from '@/modules/projects/model';
import type { Objective } from '@/modules/strategy/model/objectives';
import { objectiveAnchorId, objectiveProgressText } from './objective-text';

const NOTES =
  'Active projects linked to each objective or its key results. Progress is the mean of measured key results (PrismOS convention).';

const LINK = 'underline underline-offset-2 hover:text-primary';

/** In a row beside the project count, a percent says what it measures: "45% progress". */
const rowProgress = (objective: Objective) => objectiveProgressText(objective).replace(/^(\d+%)/, '$1 progress');

/**
 * Which objectives have active projects behind them (S-08), through the objective or one of its key
 * results (`servesObjective`), with each objective's progress as the strategy page tells it. A
 * handful of rows of counts read best as a bar list; an objective with none carries a warning icon
 * and label.
 */
export function OkrCoverage({ projects, objectives }: { projects: PrismProject[]; objectives: Objective[] }) {
  if (objectives.length === 0) {
    return (
      <ChartFrame title="No Objectives Yet" notes={NOTES}>
        <Link href="/strategy" className={`text-sm print:hidden ${LINK}`}>
          Add objectives
        </Link>
      </ChartFrame>
    );
  }

  const coverage = calculateOkrCoverage(projects, objectives);
  const uncovered = coverage.filter((c) => c.projectCount === 0);
  const most = Math.max(...coverage.map((c) => c.projectCount));
  const title =
    uncovered.length === 0
      ? 'Every Objective Has a Project Behind It'
      : uncovered.length === 1
        ? `“${uncovered[0]!.objective.title}” Has No Project Behind It`
        : `${uncovered.length} of ${objectives.length} Objectives Have No Project Behind Them`;

  return (
    <ChartFrame
      title={title}
      notes={NOTES}
      table={{
        columns: [{ label: 'Objective' }, { label: 'Projects', numeric: true }, { label: 'ECV', numeric: true }, { label: 'Progress', numeric: true }],
        rows: coverage.map((c) => [c.objective.title, c.projectCount, formatCurrencyShort(c.ecv), objectiveProgressText(c.objective)]),
      }}
    >
      <ul aria-label={title} className="flex flex-col gap-3">
        {coverage.map(({ objective, projectCount, ecv }) => (
          <li key={objective.id} className="grid gap-1 sm:grid-cols-[minmax(0,14rem)_1fr_auto] sm:items-center sm:gap-3">
            <Link href={`/strategy#${objectiveAnchorId(objective.id)}`} className={`text-sm ${LINK}`}>
              {objective.title}
            </Link>
            {projectCount === 0 ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                <AlertTriangle className="h-4 w-4" style={{ color: 'var(--viz-warning)' }} aria-hidden="true" />
                No projects
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-3 rounded-r-sm [print-color-adjust:exact]"
                  style={{ width: `${(projectCount / most) * 60}%`, background: 'var(--viz-context)' }}
                />
                <span className="whitespace-nowrap text-sm tabular-nums">
                  {projectCount} project{projectCount === 1 ? '' : 's'} · {formatCurrencyShort(ecv)}
                </span>
              </span>
            )}
            <span className="text-sm tabular-nums sm:text-right">{rowProgress(objective)}</span>
          </li>
        ))}
      </ul>
    </ChartFrame>
  );
}
