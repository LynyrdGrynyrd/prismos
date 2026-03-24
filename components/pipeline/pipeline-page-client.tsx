'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProjectDetailDrawer } from '@/components/project-detail/project-detail-drawer';
import { AddProjectModal } from '@/components/pipeline/add-project-modal';
import { FilterBar } from '@/components/pipeline/filter-bar';
import { GridView } from '@/components/pipeline/grid-view';
import { KanbanView } from '@/components/pipeline/kanban-view';
import { useStore } from '@/store';

export function PipelinePageClient() {
  const viewMode = useStore((state) => state.viewMode);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Pipeline</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Filter and review the active PIC portfolio across Kanban and grid layouts.
          </p>
        </div>
        <Button onClick={() => setAddModalOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New Project
        </Button>
      </div>

      <FilterBar />

      {viewMode === 'kanban' ? (
        <KanbanView onProjectClick={setSelectedProjectId} />
      ) : (
        <GridView onProjectClick={setSelectedProjectId} />
      )}

      <ProjectDetailDrawer
        projectId={selectedProjectId}
        onClose={() => setSelectedProjectId(null)}
      />

      <AddProjectModal open={addModalOpen} onOpenChange={setAddModalOpen} />
    </div>
  );
}
