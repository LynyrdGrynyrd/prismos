'use client';

import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Lightbulb } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { SubmitIdeaModal } from './SubmitIdeaModal';
import { IdeaReviewDialog } from './IdeaReviewDialog';
import { IdeasFilterTabs } from './IdeasFilterTabs';
import { IdeasPageHeader } from './IdeasPageHeader';
import { PrismIdeaCard } from './PrismIdeaCard';
import type { FilterTab } from './ideas-page-constants';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';

function createIdeaCounts(prismIdeas: IdeaModel[]): Record<FilterTab, number> {
  const result: Record<FilterTab, number> = {
    all: prismIdeas.length,
    submitted: 0,
    'under-review': 0,
    promoted: 0,
    declined: 0,
  };

  for (const idea of prismIdeas) {
    result[idea.status] = (result[idea.status] ?? 0) + 1;
  }

  return result;
}

function filterIdeasByTab(prismIdeas: IdeaModel[], activeTab: FilterTab) {
  return activeTab === 'all'
    ? prismIdeas
    : prismIdeas.filter((idea) => idea.status === activeTab);
}

// ---------------------------------------------------------------------------
// Page content
// ---------------------------------------------------------------------------

export function IdeasPageContent() {
  const { prismIdeas, updatePrismIdea } = useStore(
    useShallow((state) => ({
      prismIdeas: state.prismIdeas,
      updatePrismIdea: state.updatePrismIdea,
    })),
  );

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [reviewIdea, setReviewIdea] = useState<IdeaModel | null>(null);

  const counts = useMemo(() => createIdeaCounts(prismIdeas), [prismIdeas]);
  const filteredIdeas = useMemo(
    () => filterIdeasByTab(prismIdeas, activeTab),
    [prismIdeas, activeTab],
  );

  const handleStartReview = useCallback((idea: IdeaModel) => {
    setReviewIdea(idea);
  }, []);

  const handleOpenReview = useCallback((idea: IdeaModel) => {
    setReviewIdea(idea);
  }, []);

  const handleReopen = useCallback((id: string) => {
    updatePrismIdea(id, { status: 'submitted' });
    toast.success('Idea reopened');
  }, [updatePrismIdea]);

  const handleSubmitIdea = useCallback(() => {
    setSubmitModalOpen(true);
  }, []);

  const handleReviewOpenChange = useCallback((open: boolean) => {
    if (!open) {
      setReviewIdea(null);
    }
  }, []);

  return (
    <div className="space-y-6">
      <IdeasPageHeader onSubmitIdea={handleSubmitIdea} />
      <IdeasFilterTabs activeTab={activeTab} counts={counts} onTabChange={setActiveTab} />

      {filteredIdeas.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <Lightbulb className="h-10 w-10 text-muted-foreground/40 mb-3" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">
            {activeTab === 'all'
              ? 'No ideas yet. Submit the first one!'
              : `No ideas with status "${activeTab}".`}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredIdeas.map((idea) => (
            <PrismIdeaCard
              key={idea.id}
              idea={idea}
              onStartReview={handleStartReview}
              onOpenReview={handleOpenReview}
              onReopen={handleReopen}
            />
          ))}
        </div>
      )}

      <SubmitIdeaModal open={submitModalOpen} onOpenChange={setSubmitModalOpen} />

      {reviewIdea && (
        <IdeaReviewDialog
          key={reviewIdea.id}
          idea={reviewIdea}
          open={!!reviewIdea}
          onOpenChange={handleReviewOpenChange}
        />
      )}
    </div>
  );
}
