'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { IdeaSubmissionModal } from '@/components/ideas/idea-submission-modal';
import { IdeasPipeline } from '@/components/ideas/ideas-pipeline';
import { ProjectDetailDrawer } from '@/components/project-detail/project-detail-drawer';
import { Button } from '@/components/ui/button';
import { useStore } from '@/store';
import type { Idea } from '@/types/idea';

export function IdeasPageClient() {
  const addIdea = useStore((state) => state.addIdea);
  const projects = useStore((state) => state.projects);
  const [submissionOpen, setSubmissionOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const projectLookup = useMemo(
    () => new Map(projects.map((project) => [project.name, project.id])),
    [projects],
  );

  function handleViewProject(idea: Idea): void {
    const projectId = projectLookup.get(idea.title);
    if (projectId) {
      setSelectedProjectId(projectId);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Ideas Pipeline</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Capture opportunities, review them, and promote validated ideas into the portfolio.
          </p>
        </div>
        <Button onClick={() => setSubmissionOpen(true)}>
          <Plus className="h-4 w-4" />
          Submit New Idea
        </Button>
      </div>

      <IdeasPipeline onViewProject={handleViewProject} />

      <IdeaSubmissionModal
        open={submissionOpen}
        onOpenChange={setSubmissionOpen}
        onSubmit={async (values) => {
          await addIdea({
            ...values,
            nominatedBy: values.nominatedBy?.name ? values.nominatedBy as Idea['nominatedBy'] : undefined,
          });
        }}
      />

      <ProjectDetailDrawer
        projectId={selectedProjectId}
        onClose={() => setSelectedProjectId(null)}
      />
    </div>
  );
}
