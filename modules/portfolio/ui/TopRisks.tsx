'use client';

import Link from 'next/link';
import { STATUS_TONE } from '@/shared/components/status-tone';
import { cn } from '@/shared/lib/utils';
import { formatDate, todayIso } from '@/shared/lib/format-utils';
import { isActiveProject, openRisksAcross, type PrismProject } from '@/modules/projects/model';
import { RiskBandBadge } from '@/modules/projects/ui/risks/RiskBandBadge';

const SHOWN = 5;

/** The most severe open risks of the active projects, each with its project. */
export function TopRisks({ projects }: { projects: PrismProject[] }) {
  const open = openRisksAcross(projects.filter(isActiveProject));
  if (open.length === 0) return <p className="text-sm text-muted-foreground">No open risks.</p>;

  const today = todayIso();
  const DueIcon = STATUS_TONE.warning.Icon;
  const rest = open.length - SHOWN;

  return (
    <div className="flex flex-col gap-2">
      <ol aria-label="Top risks" className="flex flex-col divide-y">
        {open.slice(0, SHOWN).map(({ project, risk }) => (
          <li key={`${project.id}:${risk.id}`} className="flex flex-col gap-1 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <RiskBandBadge risk={risk} />
              <span className="font-medium">{risk.title}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              <Link href={`/pipeline/${project.id}`} className="font-medium text-foreground hover:underline">
                {project.name}
              </Link>
              {risk.owner && ` · Owner ${risk.owner}`}
            </p>
            {risk.reviewDate !== undefined && risk.reviewDate <= today && (
              <p className={cn('flex items-center gap-1 text-xs', STATUS_TONE.warning.text)}>
                <DueIcon className="h-3 w-3" aria-hidden="true" />
                Review due {formatDate(risk.reviewDate)}
              </p>
            )}
          </li>
        ))}
      </ol>
      {rest > 0 && <p className="text-xs text-muted-foreground">{rest} more open {rest === 1 ? 'risk' : 'risks'}</p>}
    </div>
  );
}
