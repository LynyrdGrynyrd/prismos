'use client';

import { useMemo } from 'react';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { useFilteredProjects } from '@/hooks/use-filtered-projects';
import { formatCurrencyShort } from '@/lib/format-utils';
import { useLegacyPortfolioConfig } from '@/store/legacy-hooks';
import type { StageDefinition } from '@/types/stage-template';
import { ProjectCard } from './project-card';

type StageColumn = {
  stage: StageDefinition;
  projects: ReturnType<typeof useFilteredProjects>;
};

const TEMPLATE_ORDER = ['pic-default', 'startup-accelerator', 'grant-lifecycle'];

export function KanbanView({ onProjectClick }: { onProjectClick: (id: string) => void }) {
  const filteredProjects = useFilteredProjects();
  const portfolioConfig = useLegacyPortfolioConfig();

  const columns = useMemo<StageColumn[]>(() => {
    const templates = portfolioConfig?.stageTemplates ?? [];
    const projectTemplateIds = new Set(filteredProjects.map((project) => project.stageTemplateId));
    const fallbackTemplateIds = filteredProjects.length === 0 ? new Set(TEMPLATE_ORDER) : projectTemplateIds;

    const selectedTemplates = templates
      .filter((template) => fallbackTemplateIds.has(template.id))
      .sort((left, right) => TEMPLATE_ORDER.indexOf(left.id) - TEMPLATE_ORDER.indexOf(right.id));

    const stageMap = new Map<string, StageDefinition>();

    selectedTemplates.forEach((template) => {
      template.stages.forEach((stage) => {
        if (!stageMap.has(stage.id)) {
          stageMap.set(stage.id, stage);
        }
      });
    });

    return Array.from(stageMap.values())
      .sort((left, right) => left.order - right.order)
      .map((stage) => ({
        stage,
        projects: filteredProjects.filter((project) => project.stageId === stage.id),
      }));
  }, [filteredProjects, portfolioConfig]);

  return (
    <ScrollArea className="w-full whitespace-nowrap rounded-xl border border-border/60 bg-muted/30">
      <div className="flex min-w-max gap-4 p-4">
        {columns.map(({ stage, projects }) => (
          <div key={stage.id} className="w-80 shrink-0">
            <div className="mb-3 flex items-center justify-between rounded-xl border border-border/60 bg-card px-4 py-3 shadow-sm">
              <div>
                <p className="text-sm font-semibold">{stage.name}</p>
                <p className="text-xs text-muted-foreground">Stage {stage.order + 1}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {projects.length} · {formatCurrencyShort(projects.reduce((s, p) => s + (p.fundingAmount ?? 0), 0))}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {projects.length > 0 ? (
                projects.map((project) => (
                  <ProjectCard key={project.id} project={project} onClick={onProjectClick} />
                ))
              ) : (
                <div className="rounded-xl border border-dashed border-border bg-background/70 px-4 py-6 text-center text-sm text-muted-foreground">
                  No projects in this stage
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
