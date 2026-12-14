'use client';

import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';
import { useStore } from '@/composition/store';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { createPrismProjectFromIdea } from '@/modules/ideas/state/create-prism-project-from-idea';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { useIdeaReviewDraft, type ReviewErrors, type ReviewField } from './useIdeaReviewDraft';
import { IdeaReviewTagEditor } from './IdeaReviewTagEditor';
import { IdeaDeclinePanel } from './IdeaDeclinePanel';

/** Each review field's input id; its error is `${id}-error`. */
const REVIEW_FIELD_IDS: Record<ReviewField, string> = {
  title: 'review-title',
  description: 'review-description',
  declineReason: 'decline-reason',
};

/** Ties a field to its error (C-06): announced with the field, and marked invalid. */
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
  onCloseAutoFocus?: (event: Event) => void;
}

export function IdeaReviewDialog({ idea, open, onOpenChange, onCloseAutoFocus }: IdeaReviewDialogProps) {
  const updatePrismIdea = useStore((s) => s.updatePrismIdea);
  const addPrismProject = useStore((s) => s.addPrismProject);
  const prismPortfolio = useStore((s) => s.prismPortfolio);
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

  /** The reviewed fields that Save Draft, Promote and Decline all write. */
  function reviewedFields() {
    return {
      title: title.trim(),
      description: description.trim(),
      score,
      reviewNotes,
      reviewedBy: reviewerName.trim() || undefined,
      tags,
    };
  }

  function handleSaveDraft() {
    if (focusInvalid(validateFields())) return;
    const now = new Date().toISOString();
    updatePrismIdea(idea.id, {
      ...reviewedFields(),
      status: 'under-review',
      reviewedAt: now,
    });
    toast.success('Review saved');
    onOpenChange(false);
  }

  function handlePromote() {
    if (focusInvalid(validateFields())) return;
    const { prismIdeas, prismProjects } = useStore.getState();
    const linkedId = prismIdeas.find((i) => i.id === idea.id)?.promotedToProjectId;
    if (prismProjects.some((p) => p.id === linkedId)) {
      toast.error('This idea is already a project');
      onOpenChange(false);
      return;
    }

    const now = new Date().toISOString();
    const projectId = crypto.randomUUID();

    addPrismProject(createPrismProjectFromIdea({
      projectId,
      title,
      description,
      submittedBy: idea.submittedBy,
      tags,
      portfolioId: prismPortfolio?.id,
      createdAt: now,
      trl: 1,
      canvasDescription: description,
    }));
    updatePrismIdea(idea.id, {
      ...reviewedFields(),
      status: 'promoted',
      promotedToProjectId: projectId,
      reviewedAt: now,
    });

    toast.success('Idea promoted to pipeline');
    onOpenChange(false);
  }

  function handleDeclineConfirm() {
    if (focusInvalid(validateFields(true))) return;
    const now = new Date().toISOString();
    // The reviewer's edits are part of the decision, as in Save Draft and Promote (C-09).
    updatePrismIdea(idea.id, {
      ...reviewedFields(),
      status: 'declined',
      declineReason: declineReason.trim(),
      reviewedAt: now,
    });
    toast.success('Idea declined');
    onOpenChange(false);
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
        {...(onCloseAutoFocus && { onCloseAutoFocus })}
      >
        <DialogHeader>
          <DialogTitle className="font-display text-navy-800 dark:text-slate-100">
            Review Idea
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Idea summary */}
          <p className="text-xs text-muted-foreground">
            Submitted by <span className="font-medium">{idea.submittedBy}</span> &middot; {submittedDate}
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
              <p id="review-title-error" className="text-xs text-destructive">
                {errors.title}
              </p>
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
              <p id="review-description-error" className="text-xs text-destructive">
                {errors.description}
              </p>
            )}
          </div>

          {/* Reviewer Name */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium" htmlFor="reviewer-name">
              Reviewer Name
            </label>
            <Input
              id="reviewer-name"
              value={reviewerName}
              onChange={(e) => handleReviewerNameChange(e.target.value)}
              placeholder="Your name"
            />
          </div>

          {/* Score: 0-10 discrete button group */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium">
              Score (0–10)
            </label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Idea score 0 to 10">
              {Array.from({ length: 11 }, (_, i) => i).map((n) => (
                <Button
                  key={n}
                  type="button"
                  size="sm"
                  variant={score === n ? 'default' : 'outline'}
                  className={
                    score === n
                      ? 'bg-navy-800 hover:bg-navy-800/90 text-white min-w-9'
                      : 'min-w-9'
                  }
                  onClick={() => setScore(score === n ? undefined : n)}
                  aria-pressed={score === n}
                >
                  {n}
                </Button>
              ))}
            </div>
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
            <p className="flex items-center gap-1.5 text-xs text-amber-700 w-full sm:w-auto sm:mr-auto">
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
            className="bg-navy-800 hover:bg-navy-800/90 text-white"
            onClick={handlePromote}
          >
            Promote to Project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
