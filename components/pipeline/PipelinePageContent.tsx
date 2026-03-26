'use client';

import { useState, useCallback } from 'react';
import { Download, Plus, LayoutGrid, TableProperties } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store';
import { exportProjectsToCsv } from '@/lib/import-export';
import { PipelineFilterBar } from './PipelineFilterBar';
import { ProjectGridView } from './ProjectGridView';
import { PortfolioOnAPageView } from './PortfolioOnAPageView';
import { AddPrismProjectModal } from './AddPrismProjectModal';

/**
 * Pipeline page client component — grid view only for Phase 1.
 * No kanban view (Phase 2).
 */
export function PipelinePageContent() {
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<string[]>([]);
  const [innovationTypeFilter, setInnovationTypeFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'page'>('grid');
  const prismProjects = useStore((s) => s.prismProjects);

  const handleExportCsv = useCallback(() => {
    const csv = exportProjectsToCsv(prismProjects);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'prismos-pipeline.csv';
    link.click();
    URL.revokeObjectURL(url);
  }, [prismProjects]);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setStageFilter([]);
    setInnovationTypeFilter([]);
    setStatusFilter([]);
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Pipeline</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review and filter innovation projects across the portfolio.
          </p>
        </div>
        <div className="flex items-center gap-2">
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
          <Button onClick={() => setAddModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Project
          </Button>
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
        onClearFilters={handleClearFilters}
      />

      <div id="tour-pipeline-grid">
        {viewMode === 'grid' ? (
          <ProjectGridView
            searchQuery={searchQuery}
            stageFilter={stageFilter}
            innovationTypeFilter={innovationTypeFilter}
            statusFilter={statusFilter}
          />
        ) : (
          <PortfolioOnAPageView
            searchQuery={searchQuery}
            stageFilter={stageFilter}
            innovationTypeFilter={innovationTypeFilter}
            statusFilter={statusFilter}
          />
        )}
      </div>

      <AddPrismProjectModal open={addModalOpen} onOpenChange={setAddModalOpen} />
    </div>
  );
}
