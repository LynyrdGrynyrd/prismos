import { AlertTriangle } from 'lucide-react';
import { calculateOkrCoverage } from '@/modules/portfolio/model/portfolio-analytics';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import { ChartFrame } from '@/shared/components/ChartFrame';
import type { PrismProject } from '@/modules/projects/model';
import type { Okr } from '@/modules/portfolio/model/prism-portfolio';

/**
 * Which OKRs have active projects behind them. Four or five rows of counts
 * read best as a bar list; an OKR with none carries a warning icon and label.
 */
export function OkrCoverage({ projects, okrs }: { projects: PrismProject[]; okrs: Okr[] }) {
  if (okrs.length === 0) {
    return <p className="text-sm text-muted-foreground">No OKRs in this portfolio.</p>;
  }

  const coverage = calculateOkrCoverage(projects, okrs);
  const uncovered = coverage.filter((c) => c.projectCount === 0);
  const most = Math.max(...coverage.map((c) => c.projectCount));
  const title =
    uncovered.length === 0
      ? 'Every OKR Has a Project Behind It'
      : uncovered.length === 1
        ? `“${uncovered[0]!.okr.objective}” Has No Project Behind It`
        : `${uncovered.length} of ${okrs.length} OKRs Have No Project Behind Them`;

  return (
    <ChartFrame
      title={title}
      notes="Active projects linked to each OKR."
      table={{
        columns: [{ label: 'OKR' }, { label: 'Projects', numeric: true }, { label: 'ECV', numeric: true }],
        rows: coverage.map((c) => [c.okr.objective, c.projectCount, formatCurrencyShort(c.ecv)]),
      }}
    >
      <ul aria-label="OKRs" className="flex flex-col gap-3">
        {coverage.map(({ okr, projectCount, ecv }) => (
          <li key={okr.id} className="grid gap-1 sm:grid-cols-[minmax(0,14rem)_1fr] sm:items-center sm:gap-3">
            <span className="text-sm">{okr.objective}</span>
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
          </li>
        ))}
      </ul>
    </ChartFrame>
  );
}
