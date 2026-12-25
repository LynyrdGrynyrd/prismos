import { STATUS_TONE } from '@/shared/components/status-tone';
import { todayIso } from '@/shared/lib/format-utils';
import type { PrismProject } from '@/modules/projects/model/prism-project';
import { calculateProjectTtm, daysBetween, formatMonths, projectStart } from '@/modules/projects/model/time-to-market';

/** How a launch compares with its target date, or null when either is missing or both are the same day. */
function slip(days: number | null): string | null {
  if (!days) return null;
  const length = formatMonths(Math.abs(days));
  return `${length === 'Under a month' ? 'under a month' : length} ${days > 0 ? 'late' : 'early'}`;
}

/**
 * Time to market from the project's start, in months: how long the launch took, or how far along the
 * project is toward its target. Nothing without a launch date, or with one before the start.
 */
export function TtmTimelineBar({ project }: { project: PrismProject }) {
  const { actualDays, projectedDays, slippageDays } = calculateProjectTtm(project);
  const Late = STATUS_TONE.warning.Icon;

  if (project.actualLaunchDate !== undefined) {
    const against = slip(slippageDays);
    return (
      <p className="text-sm">
        {actualDays === null ? 'Launched' : <>Launched in <span className="font-semibold">{formatMonths(actualDays).toLowerCase()}</span></>}
        {against && `, ${against}`}
      </p>
    );
  }
  if (projectedDays === null) return null;

  const elapsedDays = Math.max(0, daysBetween(projectStart(project), todayIso()));
  const late = elapsedDays > projectedDays;
  const text = `${formatMonths(elapsedDays)} of ${formatMonths(projectedDays).toLowerCase()} to launch`;
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <p>{text}</p>
      <div
        role="progressbar"
        aria-valuenow={Math.min(elapsedDays, projectedDays)}
        aria-valuemin={0}
        aria-valuemax={projectedDays}
        aria-valuetext={text}
        aria-label="Time to market"
        className="h-2 w-full overflow-hidden rounded-full bg-muted print:border"
      >
        <div
          className="h-full rounded-full bg-(--viz-emphasis) [print-color-adjust:exact]"
          style={{ width: `${projectedDays === 0 ? 100 : Math.min(100, (elapsedDays / projectedDays) * 100)}%` }}
        />
      </div>
      {late && (
        <p className={`flex items-center gap-1 ${STATUS_TONE.warning.text}`}>
          <Late className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Target launch passed {formatMonths(elapsedDays - projectedDays).toLowerCase()} ago
        </p>
      )}
    </div>
  );
}
