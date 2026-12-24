import { gatesAhead, isActiveProject, type PrismProject } from '@/modules/projects/model';
import { projectStart } from '@/modules/projects/model/time-to-market';
import { TtmTimelineBar } from '@/modules/projects/ui/TtmTimelineBar';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { formatDate, NO_VALUE } from '@/shared/lib/format-utils';
import { Card, CardContent } from '@/shared/ui/card';

/** The project's dates in order, from its start to its launch, under the time to market. */
export function ProjectSchedule({ project }: { project: PrismProject }) {
  const planned = isActiveProject(project) ? gatesAhead(project.processVariant, project.stage) : [];
  const dates: [term: string, date: string | undefined][] = [
    ['Started', projectStart(project)],
    ['Next gate review', project.nextGateDate],
    ...planned.map((gate): [string, string | undefined] => [`Gate ${gate} planned for`, project.projectedGateDates?.[String(gate)]]),
    ['Target launch', project.targetLaunchDate],
    ...(project.actualLaunchDate === undefined ? [] : [['Launched', project.actualLaunchDate] satisfies [string, string]]),
  ];
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4">
        <SectionHeader title="Schedule" className="mb-0" />
        <TtmTimelineBar project={project} />
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-sm">
          {dates.map(([term, date]) => (
            <div key={term} className="contents">
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="text-right tabular-nums">{date ? formatDate(date) : NO_VALUE}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
