'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { CheckCircle, XCircle } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { StageGateStageSchema } from '@/modules/projects/model';
import type { StageGateStage, PrismProject } from '@/modules/projects/model';
import { getStageLabel, stagesFor, wentElsewhere } from '@/modules/projects/model';
import { ProjectStatusBadge } from '@/modules/projects/ui/ProjectStatusBadge';
import { cn } from '@/shared/lib/utils';

const STAGE_ORDER: StageGateStage[] = StageGateStageSchema.options;

/** "Mar 2026": the month the project entered its current stage. */
function formatMonthYear(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

/**
 * The row's header: a link to the project, which a keyboard reaches. Its ::after covers the row
 * (which is `relative`), so a click anywhere on the row opens the project too.
 */
function ProjectHeader({ project, className, children }: { readonly project: PrismProject; readonly className?: string; readonly children: ReactNode }) {
  return (
    <TableHead scope="row" className={cn('h-auto p-4 whitespace-nowrap', className)}>
      <Link
        href={`/pipeline/${project.id}`}
        className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        {children}
      </Link>
    </TableHead>
  );
}

function ProjectRow({ project }: { readonly project: PrismProject }) {
  const currentIdx = STAGE_ORDER.indexOf(project.stage);

  return (
    <TableRow className="relative cursor-pointer hover:bg-muted/50 transition-colors">
      <ProjectHeader project={project} className="text-primary">
        {project.name}
      </ProjectHeader>
      {STAGE_ORDER.map((stage, idx) => {
        const isCurrent = idx === currentIdx;
        // A stage the process skips (RAPID has no scoping) is never ticked.
        const isPast = idx < currentIdx && stagesFor(project.processVariant).includes(stage);

        if (isCurrent) {
          return (
            <TableCell
              key={stage}
              className="bg-primary/10 font-medium text-center text-xs"
            >
              {project.stageChangedAt ? formatMonthYear(project.stageChangedAt) : <span aria-label="current stage">&#x25CF;</span>}
            </TableCell>
          );
        }

        if (isPast) {
          return (
            <TableCell key={stage} className="text-center">
              <CheckCircle
                className="h-3 w-3 text-success mx-auto"
                aria-label={`${getStageLabel(stage, project.processVariant)} complete`}
              />
            </TableCell>
          );
        }

        return <TableCell key={stage} />;
      })}
    </TableRow>
  );
}

function KilledProjectRow({ project }: { readonly project: PrismProject }) {
  return (
    // Dimmed with the muted text token: opacity took the name under AA contrast.
    <TableRow className="relative cursor-pointer hover:bg-muted/50 transition-colors">
      <ProjectHeader project={project}>
        {wentElsewhere(project) ? (
          <>
            {project.name} <ProjectStatusBadge status={project.status} killReason={project.killReason} />
          </>
        ) : (
          <span className="inline-flex items-center gap-1">
            <XCircle className="h-3 w-3 text-destructive shrink-0" aria-label="killed" />
            {project.name}
          </span>
        )}
      </ProjectHeader>
      {STAGE_ORDER.map((stage) => (
        <TableCell key={stage} />
      ))}
    </TableRow>
  );
}

interface PortfolioOnAPageViewProps {
  /** The projects to show, already filtered by the pipeline page. */
  projects: PrismProject[];
}

export function PortfolioOnAPageView({ projects }: PortfolioOnAPageViewProps) {
  const active = projects
    .filter((p) => p.status !== 'killed')
    .sort((a, b) => {
      if (a.innovationType < b.innovationType) return -1;
      if (a.innovationType > b.innovationType) return 1;
      return STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage);
    });

  const killed = projects.filter((p) => p.status === 'killed');

  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <caption className="sr-only">Portfolio on a Page — project stage progress matrix</caption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="min-w-[180px]">Project</TableHead>
            {STAGE_ORDER.map((stage) => (
              <TableHead key={stage} scope="col" className="text-center whitespace-nowrap text-xs">
                {getStageLabel(stage)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {active.map((project) => (
            <ProjectRow key={project.id} project={project} />
          ))}

          {killed.length > 0 && (
            <>
              <TableRow>
                <TableCell
                  colSpan={STAGE_ORDER.length + 1}
                  className="py-1 text-xs text-muted-foreground bg-muted/40 font-medium"
                >
                  Killed
                </TableCell>
              </TableRow>
              {killed.map((project) => (
                <KilledProjectRow key={project.id} project={project} />
              ))}
            </>
          )}

          {active.length === 0 && killed.length === 0 && (
            <TableRow>
              <TableCell colSpan={STAGE_ORDER.length + 1} className="text-center text-muted-foreground py-8">
                No projects yet.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
