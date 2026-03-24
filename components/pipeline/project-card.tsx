'use client';

import { memo } from 'react';
import { ArrowUpRight, CircleDot, Landmark, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatCurrencyShort, priorityColor, stageColor } from '@/lib/format-utils';
import { cn } from '@/lib/utils';
import type { Project } from '@/types/project';

function latestEcv(project: Project) {
  const latestEvaluation = [...project.evaluations]
    .sort((left, right) => Date.parse(right.evaluationDate) - Date.parse(left.evaluationDate))[0];

  if (!latestEvaluation) {
    return null;
  }

  const scenario = latestEvaluation.scenarios.find(
    (candidate) => candidate.scenarioId === latestEvaluation.activeScenarioId,
  );

  return scenario?.calculations.ecv ?? null;
}

export const ProjectCard = memo(function ProjectCard({
  project,
  onClick,
}: {
  project: Project;
  onClick: (id: string) => void;
}) {
  const ecv = latestEcv(project);

  return (
    <Card
      role="button"
      tabIndex={0}
      className="cursor-pointer border-border/60 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
      onClick={() => onClick(project.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(project.id);
        }
      }}
    >
      <CardHeader className="space-y-3 p-4 pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-none">{project.name}</p>
            <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
              <Landmark className="h-3.5 w-3.5" />
              <span className="truncate">{project.partnerName}</span>
            </p>
          </div>
          <ArrowUpRight className="mt-0.5 h-4 w-4 text-muted-foreground" />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge className={cn('border-transparent', stageColor(project.stageId))}>
            {project.stageId.replace(/-/g, ' ')}
          </Badge>
          <span className={cn('rounded px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide', priorityColor(project.priority))}>
            {project.priority}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <CircleDot className="h-3.5 w-3.5" />
            {project.status}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 p-4 pt-0">
        <p className="line-clamp-2 text-sm text-muted-foreground">{project.description || 'No summary available yet.'}</p>

        <div className="flex items-center justify-between text-sm">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Funding</p>
            <p className="mt-1 font-semibold">
              {typeof project.fundingAmount === 'number' ? formatCurrencyShort(project.fundingAmount) : 'Unspecified'}
            </p>
          </div>

          {ecv !== null ? (
            <div className="rounded-full bg-primary/10 px-3 py-1 text-right text-xs font-semibold text-primary">
              <div className="flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" />
                Score
              </div>
              <div className="mt-1 text-sm">{formatCurrencyShort(ecv)}</div>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
});
