'use client';

import { useState } from 'react';
import { optimizePortfolio } from '@/modules/scenarios/model/scenario-engine';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Checkbox } from '@/shared/ui/checkbox';
import { Label } from '@/shared/ui/label';
import { SlidersHorizontal, CheckSquare, Square } from 'lucide-react';
import { isProductProject, type InnovationType, type PrismProject } from '@/modules/projects/model';
import { formatCurrencyShort } from '@/shared/lib/format-utils';
import { SectionHeader } from '@/shared/components/SectionHeader';

/** A group per innovation type, and one for AI-adoption projects, which have none (S-12). */
type Group = InnovationType | 'ai-adoption';

const GROUP_LABELS: Record<Group, string> = {
  incremental: 'Incremental',
  adjacent: 'Adjacent',
  transformational: 'Transformational',
  radical: 'Radical',
  'ai-adoption': 'AI Adoption',
};

const GROUP_ORDER: Group[] = ['incremental', 'adjacent', 'transformational', 'radical', 'ai-adoption'];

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
  const [constraintInput, setConstraintInput] = useState('');
  const [showOptimize, setShowOptimize] = useState(false);

  const grouped = GROUP_ORDER.reduce<Record<Group, typeof activeProjects>>(
    (acc, group) => {
      acc[group] = activeProjects.filter((p) => (isProductProject(p) ? p.innovationType : 'ai-adoption') === group);
      return acc;
    },
    { incremental: [], adjacent: [], transformational: [], radical: [], 'ai-adoption': [] },
  );

  const allIds = activeProjects.map((p) => p.id);
  const includedSet = new Set(includedIds);

  function handleSelectAll() {
    onSetAll(allIds);
  }

  function handleDeselectAll() {
    onSetAll([]);
  }

  function handleOptimize() {
    const constraint = parseFloat(constraintInput);
    if (isNaN(constraint) || constraint <= 0) return;
    const optimized = optimizePortfolio(activeProjects, constraint);
    onSetAll(optimized);
    setShowOptimize(false);
    setConstraintInput('');
  }

  return (
    <Card className="border-border/60 shadow-sm h-full">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeader title="Projects" className="mb-0 flex-1" />
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={handleSelectAll} className="h-7 px-2 text-xs">
              <CheckSquare className="h-3 w-3 mr-1" />
              All
            </Button>
            <Button variant="ghost" size="sm" onClick={handleDeselectAll} className="h-7 px-2 text-xs">
              <Square className="h-3 w-3 mr-1" />
              None
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowOptimize((v) => !v)}
              className="h-7 px-2 text-xs"
              aria-expanded={showOptimize}
              aria-controls="optimize-panel"
            >
              <SlidersHorizontal className="h-3 w-3 mr-1" />
              Optimize
            </Button>
          </div>
        </div>
        {showOptimize && (
          <div id="optimize-panel" className="flex items-center gap-2">
            <Label htmlFor="resource-constraint" className="sr-only">
              Resource constraint in dollars
            </Label>
            <Input
              id="resource-constraint"
              type="number"
              min={0}
              placeholder="Resource constraint ($)"
              value={constraintInput}
              onChange={(e) => setConstraintInput(e.target.value)}
              className="h-8 text-sm"
            />
            <Button size="sm" onClick={handleOptimize} className="h-8 shrink-0">
              Run
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4 overflow-y-auto max-h-[600px]">
        {activeProjects.length === 0 && (
          <p className="text-sm text-muted-foreground">No active projects found.</p>
        )}
        {GROUP_ORDER.map((type) => {
          const projects = grouped[type];
          if (projects.length === 0) return null;
          return (
            <div key={type}>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                {GROUP_LABELS[type]}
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
