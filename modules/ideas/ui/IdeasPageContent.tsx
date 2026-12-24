'use client';

import { useCallback, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import { Lightbulb } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import { SubmitIdeaModal } from './SubmitIdeaModal';
import { IdeaReviewDialog } from './IdeaReviewDialog';
import { IdeasFilterTabs } from './IdeasFilterTabs';
import { IdeasPageHeader } from './IdeasPageHeader';
import { ideaCardId, PrismIdeaCard } from './PrismIdeaCard';
import type { FilterTab } from './ideas-page-constants';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { focusPageHeading } from '@/shared/lib/focus';

function createIdeaCounts(prismIdeas: IdeaModel[]): Record<FilterTab, number> {
  const result: Record<FilterTab, number> = {
    all: prismIdeas.length,
    submitted: 0,
    'under-review': 0,
    promoted: 0,
    declined: 0,
  };

  for (const idea of prismIdeas) {
    result[idea.status] += 1;
  }

  return result;
}

function filterIdeasByTab(prismIdeas: IdeaModel[], activeTab: FilterTab) {
  return activeTab === 'all'
    ? prismIdeas
    : prismIdeas.filter((idea) => idea.status === activeTab);
}

/**
 * Focuses the idea card's action, which a status change may have replaced (Start Review becomes
 * Continue Review), or the page heading once the card has left the filtered list (C-04).
 */
function focusIdeaCard(id: string): void {
  const action = document.getElementById(ideaCardId(id))?.querySelector<HTMLElement>('button, a[href]');
  if (action) action.focus();
  else focusPageHeading();
}

// ---------------------------------------------------------------------------
// Page content
// ---------------------------------------------------------------------------

/**
 * `ideasUnreadable`: the saved ideas could not be read. Saving them is blocked until they are reset
 * (the storage banner), so the page neither claims there are none nor takes a new one (C-34).
 */
export function IdeasPageContent({ ideasUnreadable }: { ideasUnreadable: boolean }) {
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

  const handleReopen = useCallback((id: string) => {
    // Reopen replaces itself with Start Review: render that first, then focus it.
    const saving = flushSync(() => updatePrismIdea(id, { status: 'submitted' }));
    focusIdeaCard(id);
    void saving.then((saved) => {
      if (saved) toast.success('Idea reopened');
    });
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
      <IdeasPageHeader onSubmitIdea={handleSubmitIdea} disabled={ideasUnreadable} />
      <IdeasFilterTabs activeTab={activeTab} counts={counts} onTabChange={setActiveTab} />

      {filteredIdeas.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
          <Lightbulb className="h-10 w-10 text-muted-foreground/40 mb-3" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">
            {ideasUnreadable
              ? 'Saved ideas could not be read.'
              : activeTab === 'all'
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
              onReview={setReviewIdea}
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
          onCloseAutoFocus={(event) => {
            // The dialog has no trigger, and closing it may have replaced the button that opened it.
            event.preventDefault();
            focusIdeaCard(reviewIdea.id);
          }}
        />
      )}
    </div>
  );
}
