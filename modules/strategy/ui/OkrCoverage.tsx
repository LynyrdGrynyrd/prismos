import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { calculateOkrCoverage } from '@/modules/strategy/model/okr-coverage';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { PrismProject } from '@/modules/projects/model';
import type { Objective } from '@/modules/strategy/model/objectives';
import { objectiveProgress, progressPercent } from '@/modules/strategy/model';
import { objectiveAnchorId, objectiveProgressText } from './objective-text';
import { ProgressBar } from './ProgressBar';

const NOTES =
  'Active projects linked to each objective or its key results. Progress is the mean of measured key results (PrismOS convention).';

const LINK = 'underline underline-offset-2 hover:text-primary';

/** Beside the project count, a percent says what it measures: "45% progress". */
const rowProgress = (objective: Objective) => objectiveProgressText(objective).replace(/^(\d+%)/, '$1 progress');

/**
 * Which objectives have active projects behind them, through the objective or one of its key
 * results (`servesObjective`), with each objective's progress drawn and told as the strategy page does.
 * The count is text: a bar of it beside a percent read as that percent. An objective with no project
 * carries a warning icon and label.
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
      {/* One grid for every row, so the bars start together and their lengths compare. The objective
          takes its own column once the card is wide enough to leave the bars room. */}
      <div className="@container">
        <ul aria-label={title} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-sm @2xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_auto]">
          {coverage.map(({ objective, projectCount, ecv }) => {
            const { progress } = objectiveProgress(objective);
            return (
              <li key={objective.id} className="col-span-full grid grid-cols-subgrid items-center gap-y-1">
                <Link href={`/strategy#${objectiveAnchorId(objective.id)}`} className={`col-span-full @2xl:col-span-1 ${LINK}`}>
                  {objective.title}
                </Link>
                <span className="flex items-center gap-2 tabular-nums">
                  {progress !== null && <ProgressBar percent={progressPercent(progress)} />}
                  <span>{rowProgress(objective)}</span>
                </span>
                {projectCount === 0 ? (
                  <span className="inline-flex items-center justify-end gap-1.5 font-medium">
                    <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                    No projects
                  </span>
                ) : (
                  <span className="whitespace-nowrap text-right tabular-nums">
                    {projectCount} project{projectCount === 1 ? '' : 's'} · {formatCurrencyShort(ecv)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </ChartFrame>
  );
}
