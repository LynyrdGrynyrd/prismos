'use client';

import { useState, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Plus, LayoutGrid, TableProperties } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useStore } from '@/composition/store';
import { exportProjectsToCsv } from '@/modules/projects/model/project-csv';
import { downloadCsv } from '@/shared/lib/download-csv';
import { PipelineFilterBar } from './PipelineFilterBar';
import { ProjectGridView } from './ProjectGridView';
import { PortfolioOnAPageView } from '@/modules/portfolio/ui/PortfolioOnAPageView';
import { AddPrismProjectModal } from './AddPrismProjectModal';
import type { InnovationType, PrismProject, PrismProjectStatus, StageGateStage } from '@/modules/projects/model';
import { getStageLabel, isProductProject, STAGES } from '@/modules/projects/model';
import { labelize } from '@/shared/lib/format-utils';
import { allows } from '@/platform/auth/permissions';

/**
 * The stage a project filters by: its stored stage, apart for RAPID, which names its stages
 * differently (S-12), so "Development" never lists an AI tool's "Acquisition and Testing".
 */
const RAPID_STAGE = 'rapid:';
function stageFilterValue(project: Pick<PrismProject, 'stage' | 'processVariant'>): string {
  return project.processVariant === 'rapid' ? `${RAPID_STAGE}${project.stage}` : project.stage;
}

/** Stage filter choices named as the table names them, in process order; RAPID's follow at each step. */
function stageOptions(projects: PrismProject[]) {
  const byValue = new Map(projects.map((p) => [stageFilterValue(p), p]));
  const rank = (p: PrismProject) => STAGES.indexOf(p.stage) * 2 + (p.processVariant === 'rapid' ? 1 : 0);
  return Array.from(byValue.entries())
    .toSorted(([, a], [, b]) => rank(a) - rank(b))
    .map(([value, p]) => ({ value, label: getStageLabel(p.stage, p.processVariant) }));
}

const labelled = (values: string[]) => values.map((value) => ({ value, label: labelize(value) }));

export function PipelinePageContent({
  initialStage,
  initialType,
  initialStatuses = [],
}: {
  initialStage?: StageGateStage;
  initialType?: InnovationType;
  initialStatuses?: PrismProjectStatus[];
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string[]>(initialStage ? [initialStage] : []);
  const [innovationTypeFilter, setInnovationTypeFilter] = useState<string[]>(initialType ? [initialType] : []);
  const [statusFilter, setStatusFilter] = useState<string[]>(initialStatuses);
  // A new link (a chart bar, the sidebar, Clear filters) seeds the filters afresh; the view stays.
  const seeds = JSON.stringify([initialStage, initialType, initialStatuses]);
  const [seededFrom, setSeededFrom] = useState(seeds);
  if (seeds !== seededFrom) {
    setSeededFrom(seeds);
    setSearchQuery('');
    setStageFilter(initialStage ? [initialStage] : []);
    setInnovationTypeFilter(initialType ? [initialType] : []);
    setStatusFilter(initialStatuses);
  }
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'page'>('grid');
  const prismProjects = useStore((s) => s.prismProjects);
  const router = useRouter();

  const handleExportCsv = useCallback(() => {
    downloadCsv('prismos-pipeline.csv', exportProjectsToCsv(prismProjects));
  }, [prismProjects]);

  const search = useRef<HTMLInputElement>(null);
  const handleClearFilters = useCallback(() => {
    // Clear filters goes with the filters it cleared: focus the search, not <body> (B-30).
    search.current?.focus();
    setSearchQuery('');
    setStageFilter([]);
    setInnovationTypeFilter([]);
    setStatusFilter([]);
    // A chart link's query seeded the filters; drop it too, so a refresh doesn't bring them back.
    // router.replace, not history.replaceState: Next would restore the seeded page on Forward.
    if (window.location.search) router.replace('/pipeline', { scroll: false });
  }, [router]);

  const filterOptions = useMemo(() => {
    const stages = stageOptions(prismProjects);
    // An AI-adoption project's innovation type is a hidden stored default (S-12).
    const innovationTypes = Array.from(
      new Set(prismProjects.filter(isProductProject).map((project) => project.innovationType)),
    ).sort();
    const statuses = Array.from(new Set(prismProjects.map((project) => project.status))).sort();
    return { stages, innovationTypes: labelled(innovationTypes), statuses: labelled(statuses) };
  }, [prismProjects]);

  const filteredProjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return prismProjects.filter((project) => {
      if (
        query &&
        !project.name.toLowerCase().includes(query) &&
        !project.description.toLowerCase().includes(query) &&
        !project.lead.toLowerCase().includes(query) &&
        !project.sponsor.toLowerCase().includes(query)
      ) {
        return false;
      }

      if (stageFilter.length > 0 && !stageFilter.includes(stageFilterValue(project))) {
        return false;
      }

      if (
        innovationTypeFilter.length > 0 &&
        (!isProductProject(project) || !innovationTypeFilter.includes(project.innovationType))
      ) {
        return false;
      }

      if (statusFilter.length > 0 && !statusFilter.includes(project.status)) {
        return false;
      }

      return true;
    });
  }, [prismProjects, searchQuery, stageFilter, innovationTypeFilter, statusFilter]);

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
    <div className="space-y-4">
      <div className="flex justify-end">
        {/* Wraps on a phone: unwrapped, justify-end pushed the view toggle off the left edge (B-12). */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="flex items-center rounded-md border">
            <Button
              variant={viewMode === 'grid' ? 'default' : 'ghost'}
              size="sm"
              className="rounded-r-none border-0"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
              <span className="ml-1 hidden sm:inline">Grid</span>
            </Button>
            <Button
              variant={viewMode === 'page' ? 'default' : 'ghost'}
              size="sm"
              className="rounded-l-none border-0"
              onClick={() => setViewMode('page')}
              aria-pressed={viewMode === 'page'}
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
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        stageFilter={stageFilter}
        onStageFilterChange={setStageFilter}
        innovationTypeFilter={innovationTypeFilter}
        onInnovationTypeFilterChange={setInnovationTypeFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        stages={filterOptions.stages}
        innovationTypes={filterOptions.innovationTypes}
        statuses={filterOptions.statuses}
        onClearFilters={handleClearFilters}
        searchRef={search}
      />

      <div id="tour-pipeline-grid">
        {/* With no match, either view says so and offers Clear filters, not "No projects yet" (B-14). */}
        {viewMode === 'grid' || filteredProjects.length === 0 ? (
          <ProjectGridView projects={filteredProjects} onClearFilters={handleClearFilters} />
        ) : (
          <PortfolioOnAPageView projects={filteredProjects} />
        )}
      </div>
    </div>
  );
}
