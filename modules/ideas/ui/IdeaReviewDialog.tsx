'use client';

import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { useStore } from '@/composition/store';
import { Button } from '@/shared/ui/button';
import { ScoreButtonGroup } from '@/shared/components/ScoreButtonGroup';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { createPrismProjectFromIdea } from '@/modules/ideas/model';
import { DEFAULT_PORTFOLIO_ID } from '@/modules/portfolio/model';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { useIdeaReviewDraft, type ReviewErrors, type ReviewField } from './useIdeaReviewDraft';
import { IdeaReviewTagEditor } from './IdeaReviewTagEditor';
import { IdeaDeclinePanel } from './IdeaDeclinePanel';
import { FieldError } from '@/shared/components/FieldError';
import { changesBetween } from '@/shared/lib/patch';
import { newId } from '@/shared/lib/new-id';
import { authClient } from '@/platform/auth/auth-client';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

/** Each review field's input id; its error is `${id}-error`. */
const REVIEW_FIELD_IDS: Record<ReviewField, string> = {
  title: 'review-title',
  description: 'review-description',
  declineReason: 'decline-reason',
};

/** Ties a field to its error: announced with the field, and marked invalid. */
function errorProps(field: ReviewField, errors: ReviewErrors) {
  return errors[field]
    ? { 'aria-invalid': true, 'aria-describedby': `${REVIEW_FIELD_IDS[field]}-error` }
    : {};
}

/** Focuses the first invalid field and reports whether there was one. */
function focusInvalid(field: ReviewField | null): boolean {
  if (field === null) return false;
  document.getElementById(REVIEW_FIELD_IDS[field])?.focus();
  return true;
}

interface IdeaReviewDialogProps {
  idea: IdeaModel;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where focus goes once the dialog has closed: it has no trigger to return to. */
  onCloseAutoFocus: (event: Event) => void;
}

/** Takes a promotion back: the project goes, and the idea is as it was before its review. `promotedAt` is the idea's version then: someone's change since would go with it. */
async function undoPromotion(idea: IdeaModel, projectId: string, promotedAt: string | undefined): Promise<void> {
  const { prismIdeas, prismProjects, deletePrismProject, updatePrismIdea } = useStore.getState();
  if (prismIdeas.find((i) => i.id === idea.id)?.updatedAt !== promotedAt) {
    toast.error('Nothing was undone: the idea has changed since.');
    return;
  }
  const project = prismProjects.find((p) => p.id === projectId);
  if (project && project.updatedAt !== project.createdAt) {
    toast.error('The project has changed since. Delete it on its own page.');
    return;
  }
  // A refused delete has said why, and the idea stays the project's.
  if (project && !(await deletePrismProject(projectId))) return;
  const { title, description, status, score, reviewNotes, reviewedAt, reviewedBy, tags } = idea;
  await updatePrismIdea(idea.id, { title, description, status, score, reviewNotes, reviewedAt, reviewedBy, tags, promotedToProjectId: undefined });
}

export function IdeaReviewDialog(props: IdeaReviewDialogProps) {
  return isAuthEnabled() ? <SignedInIdeaReviewDialog {...props} /> : <ReviewDialog {...props} signedInName={null} />;
}

/** In DB mode the signed-in member reviews under their own name, as they submit under it. */
function SignedInIdeaReviewDialog(props: IdeaReviewDialogProps) {
  const { data: session } = authClient.useSession();
  const name = session?.user ? session.user.name || session.user.email : null;
  return <ReviewDialog {...props} signedInName={name} />;
}

function ReviewDialog({ idea, open, onOpenChange, onCloseAutoFocus, signedInName }: IdeaReviewDialogProps & { signedInName: string | null }) {
  const router = useRouter();
  const updatePrismIdea = useStore((s) => s.updatePrismIdea);
  const addPrismProject = useStore((s) => s.addPrismProject);
  const saving = useRef(false);
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const defaultDiscountRate = useStore((s) => s.portfolioSettings.defaultDiscountRate);
  const {
    addTag,
    decliningMode,
    declineReason,
    description,
    errors,
    handleReviewerNameChange,
    removeTag,
    reviewNotes,
    reviewerName,
    score,
    setDecliningMode,
    setDeclineReason,
    setDescription,
    setReviewNotes,
    setScore,
    setTagInput,
    setTitle,
    tagInput,
    tags,
    title,
    validateFields,
  } = useIdeaReviewDraft(idea);
  const declineButton = useRef<HTMLButtonElement>(null);

  /** The reviewed fields that Save Draft, Promote and Decline all write: those the reviewer changed, and who did. */
  function reviewedFields() {
    const { title: was, description: described, score: scored, reviewNotes: notes = '', tags: tagged = [] } = idea;
    return {
      ...changesBetween(
        { title: was, description: described, score: scored, reviewNotes: notes, tags: tagged },
        { title: title.trim(), description: description.trim(), score, reviewNotes, tags },
      ),
      reviewedBy: signedInName ?? (reviewerName.trim() || undefined),
    };
  }

  /** Runs one save at a time; says so and closes once it lands. A refused one has said why, and the dialog keeps the review. */
  async function saveAndClose(save: () => Promise<boolean>, announce: () => void): Promise<void> {
    if (saving.current) return;
    saving.current = true;
    const saved = await save();
    saving.current = false;
    if (!saved) return;
    announce();
    onOpenChange(false);
  }

  function handleSaveDraft() {
    if (focusInvalid(validateFields())) return;
    const now = new Date().toISOString();
    void saveAndClose(
      () => updatePrismIdea(idea.id, { ...reviewedFields(), status: 'under-review', reviewedAt: now }),
      () => toast.success('Review saved'),
    );
  }

  function handlePromote() {
    if (saving.current || focusInvalid(validateFields())) return;
    const { prismIdeas, prismProjects } = useStore.getState();
    const linkedId = prismIdeas.find((i) => i.id === idea.id)?.promotedToProjectId;
    if (prismProjects.some((p) => p.id === linkedId)) {
      toast.error('This idea is already a project');
      onOpenChange(false);
      return;
    }

    const now = new Date().toISOString();
    const projectId = newId();

    const project = createPrismProjectFromIdea({
      projectId,
      title,
      description,
      submittedBy: idea.submittedBy,
      tags,
      portfolioId: prismPortfolio?.id ?? DEFAULT_PORTFOLIO_ID,
      discountRate: defaultDiscountRate,
      createdAt: now,
      canvasDescription: description,
    });
    void saveAndClose(async () => {
      // The idea first: when someone else has just decided it, this is refused and makes no second project.
      const promoted = await updatePrismIdea(idea.id, {
        ...reviewedFields(),
        status: 'promoted',
        promotedToProjectId: projectId,
        reviewedAt: now,
      });
      if (!promoted) return false;
      if (await addPrismProject(project)) return true;
      await updatePrismIdea(idea.id, { status: idea.status, promotedToProjectId: undefined, reviewedAt: idea.reviewedAt });
      return false;
    }, () => {
      const promotedAt = useStore.getState().prismIdeas.find((i) => i.id === idea.id)?.updatedAt;
      toast.success('Idea promoted to pipeline', {
        action: { label: 'Open', onClick: () => router.push(`/pipeline/${projectId}`) },
        cancel: { label: 'Undo', onClick: () => void undoPromotion(idea, projectId, promotedAt) },
      });
    });
  }

  function handleDeclineConfirm() {
    if (focusInvalid(validateFields(true))) return;
    const now = new Date().toISOString();
    // The reviewer's edits are part of the decision, as in Save Draft and Promote.
    void saveAndClose(
      () => updatePrismIdea(idea.id, { ...reviewedFields(), status: 'declined', declineReason: declineReason.trim(), reviewedAt: now }),
      () => toast.success('Idea declined'),
    );
  }

  const submittedDate = new Date(idea.submittedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader>
          <DialogTitle className="font-display text-primary">
            Review Idea
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Idea summary */}
          <p className="text-xs text-muted-foreground">
            Submitted by <span className="font-medium">{idea.submittedBy}</span>
            {idea.agent !== undefined && `, through ${idea.agent}`} &middot; {submittedDate}
          </p>

          {/* Title */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium" htmlFor="review-title">
              Title
            </label>
            <Input
              id="review-title"
              required
              {...errorProps('title', errors)}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Idea title"
            />
            {errors.title && (
              <FieldError id="review-title-error">
                {errors.title}
              </FieldError>
            )}
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium" htmlFor="review-description">
              Description
            </label>
            <Textarea
              id="review-description"
              required
              {...errorProps('description', errors)}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Idea description"
              rows={3}
            />
            {errors.description && (
              <FieldError id="review-description-error">
                {errors.description}
              </FieldError>
            )}
          </div>

          {/* Reviewer Name: the signed-in member's own in DB mode */}
          {signedInName === null && <div className="space-y-1.5">
            <label className="block text-sm font-medium" htmlFor="reviewer-name">
              Reviewer Name
            </label>
            <Input
              id="reviewer-name"
              value={reviewerName}
              onChange={(e) => handleReviewerNameChange(e.target.value)}
              placeholder="Your name"
            />
          </div>}

          {/* Score: 0-10 discrete button group, the shared one */}
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Score (0–10)</p>
            <ScoreButtonGroup
              min={0}
              label="Score (0–10)"
              value={score ?? null}
              // Pressing the score again clears it.
              onChange={(n) => setScore(score === n ? undefined : n)}
            />
          </div>

          {/* Reviewer Notes */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium" htmlFor="review-notes">
              Reviewer Notes
            </label>
            <Textarea
              id="review-notes"
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="Optional notes for the review record..."
              rows={2}
            />
          </div>

          <IdeaReviewTagEditor
            tags={tags}
            tagInput={tagInput}
            addTag={addTag}
            onTagInputChange={setTagInput}
            onTagRemove={removeTag}
          />

          {decliningMode && (
            <IdeaDeclinePanel
              declineReason={declineReason}
              error={errors.declineReason}
              onDeclineReasonChange={setDeclineReason}
              onConfirm={handleDeclineConfirm}
              onCancel={() => {
                // Cancel leaves with the panel: hand focus back to Decline.
                flushSync(() => setDecliningMode(false));
                declineButton.current?.focus();
              }}
            />
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2 pt-2">
          {/* Promote warning if no score */}
          {score === undefined && (
            <p className="flex items-center gap-1.5 text-xs text-warning w-full sm:w-auto sm:mr-auto">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Score recommended before promoting
            </p>
          )}

          <Button
            type="button"
            variant="ghost"
            onClick={handleSaveDraft}
          >
            Save Draft
          </Button>

          {!decliningMode && (
            <Button
              ref={declineButton}
              type="button"
              variant="outline"
              className="border-destructive text-destructive hover:bg-destructive/10"
              onClick={() => setDecliningMode(true)}
            >
              Decline
            </Button>
          )}

          <Button
            type="button"
            onClick={handlePromote}
          >
            Promote to Project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
