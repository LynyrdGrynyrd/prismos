'use client';

import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Label } from '@/shared/ui/label';
import { CheckSquare, Square } from 'lucide-react';
import { PROJECT_LANE_LABELS, PROJECT_LANES, projectLane, type PrismProject, type ProjectLane } from '@/modules/projects/model';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import { SectionHeader } from '@/shared/components/SectionHeader';

interface ScenarioProjectListProps {
  activeProjects: PrismProject[];
  includedIds: string[];
  onToggle: (projectId: string) => void;
  onSetAll: (ids: string[]) => void;
}

export function ScenarioProjectList({
  activeProjects,
  includedIds,
  onToggle,
  onSetAll,
}: ScenarioProjectListProps) {
  const grouped = PROJECT_LANES.reduce<Record<ProjectLane, typeof activeProjects>>(
    (acc, group) => {
      acc[group] = activeProjects.filter((p) => projectLane(p) === group);
      return acc;
    },
    { incremental: [], adjacent: [], transformational: [], radical: [], 'ai-adoption': [] },
  );

  const includedSet = new Set(includedIds);

  return (
    <Card className="border-border/60 shadow-sm h-full">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeader title="Projects" className="mb-0 flex-1" />
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => onSetAll(activeProjects.map((p) => p.id))} className="h-7 px-2 text-xs">
              <CheckSquare className="h-3 w-3 mr-1" />
              All
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onSetAll([])} className="h-7 px-2 text-xs">
              <Square className="h-3 w-3 mr-1" />
              None
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 overflow-y-auto max-h-[600px]">
        {activeProjects.length === 0 && (
          <p className="text-sm text-muted-foreground">No active projects found.</p>
        )}
        {PROJECT_LANES.map((type) => {
          const projects = grouped[type];
          if (projects.length === 0) return null;
          return (
            <div key={type}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                {PROJECT_LANE_LABELS[type]}
              </p>
              <div className="space-y-2">
                {projects.map((project) => {
                  const checked = includedSet.has(project.id);
                  return (
                    <div key={project.id} className="flex items-start gap-2">
                      <Checkbox
                        id={`project-${project.id}`}
                        checked={checked}
                        onCheckedChange={() => onToggle(project.id)}
                        // A tick is a filled box: it prints only with its background (A-18).
                        className="mt-0.5"
                      />
                      <Label
                        htmlFor={`project-${project.id}`}
                        className="text-sm leading-snug cursor-pointer font-normal"
                      >
                        {project.name}
                        {project.financials.ecv !== null && (
                          <span className="ml-1.5 text-xs text-muted-foreground">
                            {formatCurrencyShort(project.financials.ecv)} ECV
                          </span>
                        )}
                      </Label>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
