'use client';

import { useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PipelineFilterBar } from './PipelineFilterBar';
import { ProjectGridView } from './ProjectGridView';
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
        <Button onClick={() => setAddModalOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Project
        </Button>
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
        <ProjectGridView
          searchQuery={searchQuery}
          stageFilter={stageFilter}
          innovationTypeFilter={innovationTypeFilter}
          statusFilter={statusFilter}
        />
      </div>

      <AddPrismProjectModal open={addModalOpen} onOpenChange={setAddModalOpen} />
    </div>
  );
}
