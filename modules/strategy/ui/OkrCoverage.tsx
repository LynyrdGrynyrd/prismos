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
  let title = `${uncovered.length} of ${objectives.length} Objectives Have No Project Behind Them`;
  if (uncovered.length === 0) title = 'Every Objective Has a Project Behind It';
  else if (uncovered.length === 1) title = `“${uncovered[0]!.objective.title}” Has No Project Behind It`;

  return (
    <ChartFrame
      title={title}
      notes={NOTES}
      table={{
        columns: [{ label: 'Objective' }, { label: 'Projects', numeric: true }, { label: 'ECV', numeric: true }, { label: 'Progress', numeric: true }],
        rows: coverage.map((c) => [c.objective.title, c.projectCount, formatCurrencyShort(c.ecv), objectiveProgressText(c.objective)]),
      }}
    >
      {/* One grid for every row, so all bars share one track and their lengths compare (A-02). The
          objective and progress take their own columns only when the card is wide enough to leave the
          bars room. */}
      <div className="@container">
        <ul
          aria-label={title}
          className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-3 @2xl:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto_auto]"
        >
          {coverage.map(({ objective, projectCount, ecv }) => (
            <li key={objective.id} className="col-span-full grid grid-cols-subgrid items-center gap-y-1">
              <Link href={`/strategy#${objectiveAnchorId(objective.id)}`} className={`col-span-full text-sm @2xl:col-span-1 ${LINK}`}>
                {objective.title}
              </Link>
              {projectCount === 0 ? (
                <span className="col-span-2 inline-flex items-center gap-1.5 text-sm font-medium">
                  <AlertTriangle className="h-4 w-4" style={{ color: 'var(--viz-warning)' }} aria-hidden="true" />
                  No projects
                </span>
              ) : (
                <>
                  <span
                    aria-hidden="true"
                    className="h-3 rounded-r-sm [print-color-adjust:exact]"
                    style={{ width: `${(projectCount / most) * 100}%`, background: 'var(--viz-context)' }}
                  />
                  <span className="whitespace-nowrap text-sm tabular-nums">
                    {projectCount} project{projectCount === 1 ? '' : 's'} · {formatCurrencyShort(ecv)}
                  </span>
                </>
              )}
              <span className="col-span-full text-sm tabular-nums @2xl:col-span-1 @2xl:text-right">{rowProgress(objective)}</span>
            </li>
          ))}
        </ul>
      </div>
    </ChartFrame>
  );
}
