'use client';

import { useRouter } from 'next/navigation';
import { CheckCircle, XCircle } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { useStore } from '@/composition/store';
import { StageGateStageSchema } from '@/modules/projects/model';
import type { StageGateStage, PrismProject } from '@/modules/projects/model';
import { getStageLabel, stagesFor } from '@/modules/projects/model';

const STAGE_ORDER: StageGateStage[] = StageGateStageSchema.options;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

function ProjectRow({ project }: { readonly project: PrismProject }) {
  const router = useRouter();
  const currentIdx = STAGE_ORDER.indexOf(project.stage);

  return (
    <TableRow
      className="cursor-pointer hover:bg-muted/50 transition-colors"
      onClick={() => router.push(`/pipeline/${project.id}`)}
    >
      <TableCell scope="row" className="font-medium whitespace-nowrap text-navy-800 dark:text-amber-400">
        {project.name}
      </TableCell>
      {STAGE_ORDER.map((stage, idx) => {
        const isCurrent = idx === currentIdx;
        // A stage the process skips (RAPID has no scoping) is never ticked.
        const isPast = idx < currentIdx && stagesFor(project.processVariant).includes(stage);

        if (isCurrent) {
          return (
            <TableCell
              key={stage}
              className="bg-navy-800/10 font-medium text-center text-xs"
            >
              {project.stageChangedAt ? formatDate(project.stageChangedAt) : <span aria-label="current stage">&#x25CF;</span>}
            </TableCell>
          );
        }

        if (isPast) {
          return (
            <TableCell key={stage} className="text-center">
              <CheckCircle
                className="h-3 w-3 text-green-600 mx-auto"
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
    <TableRow className="opacity-60">
      <TableCell scope="row" className="font-medium whitespace-nowrap">
        <span className="inline-flex items-center gap-1">
          <XCircle className="h-3 w-3 text-destructive shrink-0" aria-label="discontinued" />
          {project.name}
        </span>
      </TableCell>
      {STAGE_ORDER.map((stage) => (
        <TableCell key={stage} />
      ))}
    </TableRow>
  );
}

interface PortfolioOnAPageViewProps {
  projects?: PrismProject[];
  searchQuery?: string;
  stageFilter?: string[];
  innovationTypeFilter?: string[];
  statusFilter?: string[];
}

export function PortfolioOnAPageView({
  projects,
  searchQuery = '',
  stageFilter = [],
  innovationTypeFilter = [],
  statusFilter = [],
}: PortfolioOnAPageViewProps) {
  const storeProjects = useStore((s) => s.prismProjects);
  const prismProjects = projects ?? storeProjects;

  const filtered = projects ?? prismProjects.filter((p) => {
    if (
      searchQuery &&
      !p.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !p.description.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    if (stageFilter.length > 0 && !stageFilter.includes(p.stage)) return false;
    if (innovationTypeFilter.length > 0 && !innovationTypeFilter.includes(p.innovationType)) return false;
    if (statusFilter.length > 0 && !statusFilter.includes(p.status)) return false;
    return true;
  });

  const active = filtered
    .filter((p) => p.status !== 'killed')
    .sort((a, b) => {
      if (a.innovationType < b.innovationType) return -1;
      if (a.innovationType > b.innovationType) return 1;
      return STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage);
    });

  const killed = filtered.filter((p) => p.status === 'killed');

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
                  Discontinued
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
