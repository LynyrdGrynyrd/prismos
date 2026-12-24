'use client';

import { useState, useCallback, useMemo, useRef } from 'react';
import { Download, Plus, LayoutGrid, Search, TableProperties } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useStore } from '@/composition/store';
import { exportProjectsToCsv } from '@/modules/projects/model/project-csv';
import { downloadCsv } from '@/shared/lib/download-csv';
import { PipelineFilterBar } from './PipelineFilterBar';
import { ProjectGridView } from './ProjectGridView';
import { PortfolioOnAPageView } from '@/modules/portfolio/ui/PortfolioOnAPageView';
import { AddPrismProjectModal } from './AddPrismProjectModal';
import type { PrismProject } from '@/modules/projects/model';
import { getStageLabel, InnovationTypeSchema, isActiveProject, isProductProject, PrismProjectStatusSchema, STAGES } from '@/modules/projects/model';
import { DEFAULT_VIEW, filterCounts, filterPipeline, isDefaultStatuses, stageFilterValue } from './pipeline-view';
import { usePipelineView } from './use-pipeline-view';
import { labelize } from '@/shared/lib/format-utils';
import { allows } from '@/platform/auth/permissions';

/** Stage filter choices named as the table names them, in process order; RAPID's follow at each step. */
function stageOptions(projects: PrismProject[]) {
  const byValue = new Map(projects.map((p) => [stageFilterValue(p), p]));
  const rank = (p: PrismProject) => STAGES.indexOf(p.stage) * 2 + (p.processVariant === 'rapid' ? 1 : 0);
  return Array.from(byValue.entries())
    .toSorted(([, a], [, b]) => rank(a) - rank(b))
    .map(([value, p]) => ({ value, label: getStageLabel(p.stage, p.processVariant) }));
}

const labelled = <T extends string>(values: T[]) => values.map((value) => ({ value, label: labelize(value) }));

export function PipelinePageContent() {
  const [view, changeView] = usePipelineView();
  const [addModalOpen, setAddModalOpen] = useState(false);
  const prismProjects = useStore((s) => s.prismProjects);

  const handleExportCsv = useCallback(() => {
    downloadCsv('prismos-pipeline.csv', exportProjectsToCsv(prismProjects));
  }, [prismProjects]);

  const search = useRef<HTMLInputElement>(null);
  const handleClearFilters = useCallback(() => {
    // Clear filters goes with the filters it cleared: focus the search, not <body> (B-30).
    search.current?.focus();
    const { search: text, stages, types, statuses } = DEFAULT_VIEW;
    changeView({ search: text, stages, types, statuses });
  }, [changeView]);

  const filterOptions = useMemo(() => {
    const stages = stageOptions(prismProjects);
    // An AI-adoption project's innovation type is a hidden stored default (S-12).
    const types = new Set(prismProjects.filter(isProductProject).map((project) => project.innovationType));
    const statuses = new Set(prismProjects.map((project) => project.status));
    return {
      stages,
      innovationTypes: labelled(InnovationTypeSchema.options.filter((type) => types.has(type))),
      statuses: labelled(PrismProjectStatusSchema.options.filter((status) => statuses.has(status))),
    };
  }, [prismProjects]);

  const { shown, ended } = useMemo(() => filterPipeline(prismProjects, view), [prismProjects, view]);

  // Adding a project takes edit:projects in DB mode (D-02).
  const canAdd = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const addProject = canAdd && (
    <AddPrismProjectModal
      open={addModalOpen}
      onOpenChange={setAddModalOpen}
      trigger={
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Project
        </Button>
      }
    />
  );

  // An empty portfolio offers its one next step; filters and views have nothing to show.
  if (prismProjects.length === 0) {
    return (
      <div id="tour-pipeline-grid" className="flex flex-col items-center gap-3 py-12 text-center">
        <p className="text-sm font-medium">No projects yet</p>
        {addProject}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        {/* Wraps on a phone: unwrapped, justify-end pushed the view toggle off the left edge (B-12). */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="flex items-center rounded-md border">
            <Button
              variant={view.layout === 'grid' ? 'default' : 'ghost'}
              size="sm"
              className="rounded-r-none border-0"
              onClick={() => changeView({ layout: 'grid' })}
              aria-pressed={view.layout === 'grid'}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
              <span className="ml-1 hidden sm:inline">Grid</span>
            </Button>
            <Button
              variant={view.layout === 'page' ? 'default' : 'ghost'}
              size="sm"
              className="rounded-l-none border-0"
              onClick={() => changeView({ layout: 'page' })}
              aria-pressed={view.layout === 'page'}
              aria-label="Portfolio on a Page view"
            >
              <TableProperties className="h-4 w-4" />
              <span className="ml-1 hidden sm:inline">Page</span>
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
          {addProject}
        </div>
      </div>

      <PipelineFilterBar
        view={view}
        onChange={changeView}
        stages={filterOptions.stages}
        innovationTypes={filterOptions.innovationTypes}
        statuses={filterOptions.statuses}
        onClearFilters={handleClearFilters}
        searchRef={search}
      />

      <div className="flex flex-wrap items-center gap-x-3 text-sm">
        <p role="status" className="tabular-nums">
          {shown.length} of {prismProjects.length} projects
        </p>
        {isDefaultStatuses(view.statuses) && ended > 0 && (
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => changeView({ statuses: [] })}>
            Show {ended} killed or completed
          </Button>
        )}
        {view.statuses.length === 0 && shown.some((project) => !isActiveProject(project)) && (
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => changeView({ statuses: DEFAULT_VIEW.statuses })}>
            Hide killed and completed
          </Button>
        )}
      </div>

      <div id="tour-pipeline-grid">
        {shown.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center text-muted-foreground">
            <Search className="h-10 w-10" aria-hidden="true" />
            {filterCounts(view).all > 0 ? (
              <>
                <p className="text-sm font-medium">No projects match your filters</p>
                <Button variant="outline" size="sm" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              </>
            ) : (
              <p className="text-sm font-medium">No projects under way</p>
            )}
          </div>
        ) : view.layout === 'grid' ? (
          <ProjectGridView
            projects={shown}
            sort={view.sort}
            direction={view.direction}
            onSort={(sort, direction) => changeView({ sort, direction })}
          />
        ) : (
          <PortfolioOnAPageView projects={shown} />
        )}
      </div>
    </div>
  );
}
