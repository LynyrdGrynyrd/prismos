'use client';

import { useCallback, useMemo } from 'react';
import { Lightbulb } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { IdeaCard } from '@/components/ideas/idea-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useStore } from '@/store';
import type { Idea } from '@/types/idea';

const IDEA_COLUMNS: Array<{ status: Idea['status']; title: string }> = [
  { status: 'submitted', title: 'Submitted' },
  { status: 'under-review', title: 'Under Review' },
  { status: 'promoted', title: 'Promoted' },
  { status: 'declined', title: 'Declined' },
];

export function IdeasPipeline({ onViewProject }: { onViewProject?: (idea: Idea) => void }) {
  const { ideas, updateIdeaStatus, promoteIdeaToProject, voteOnIdea } = useStore(useShallow((state) => ({
    ideas: state.ideas,
    updateIdeaStatus: state.updateIdeaStatus,
    promoteIdeaToProject: state.promoteIdeaToProject,
    voteOnIdea: state.voteOnIdea,
  })));

  const handleStartReview = useCallback((id: string) => updateIdeaStatus(id, 'under-review'), [updateIdeaStatus]);
  const handleDecline = useCallback((id: string, reason: string) => updateIdeaStatus(id, 'declined', reason), [updateIdeaStatus]);

  const groupedIdeas = useMemo(() => {
    return IDEA_COLUMNS.map((column) => ({
      ...column,
      ideas: ideas.filter((idea) => idea.status === column.status),
    }));
  }, [ideas]);

  if (ideas.length === 0) {
    return (
      <Card className="border-border/60 shadow-sm">
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <Lightbulb className="h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-semibold">No ideas in the pipeline yet</h3>
          <p className="mt-2 text-sm text-muted-foreground">Submit the first idea to start the review flow.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {groupedIdeas.map((column) => (
        <div key={column.status} className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-border/60 bg-card px-4 py-3 shadow-sm">
            <CardTitle className="text-base">{column.title}</CardTitle>
            <span className="rounded-full bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">
              {column.ideas.length}
            </span>
          </div>
          <div className="space-y-3">
            {column.ideas.map((idea) => (
              <IdeaCard
                key={idea.id}
                idea={idea}
                onStartReview={handleStartReview}
                onPromote={promoteIdeaToProject}
                onDecline={handleDecline}
                onVote={voteOnIdea}
                onViewProject={onViewProject}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
