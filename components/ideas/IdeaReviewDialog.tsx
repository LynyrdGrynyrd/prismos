'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { X, AlertTriangle } from 'lucide-react';
import { useStore } from '@/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { IdeaModel } from '@/types/idea-model';
import type { PrismProject } from '@/types/prism-project';
import { DEMO_PORTFOLIO_ID } from '@/data/demo-portfolio';

const REVIEWER_KEY = 'prismos-reviewer-name';

interface IdeaReviewDialogProps {
  idea: IdeaModel;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function IdeaReviewDialog({ idea, open, onOpenChange }: IdeaReviewDialogProps) {
  const updatePrismIdea = useStore((s) => s.updatePrismIdea);
  const addPrismProject = useStore((s) => s.addPrismProject);
  const prismPortfolio = useStore((s) => s.prismPortfolio);

  const [title, setTitle] = useState(idea.title);
  const [description, setDescription] = useState(idea.description);
  const [reviewerName, setReviewerName] = useState('');
  const [score, setScore] = useState<number | undefined>(idea.score);
  const [reviewNotes, setReviewNotes] = useState(idea.reviewNotes ?? '');
  const [tags, setTags] = useState<string[]>(idea.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [decliningMode, setDecliningMode] = useState(false);
  const [declineReason, setDeclineReason] = useState('');

  // Sync fields when idea prop changes (dialog reopened for different idea)
  useEffect(() => {
    setTitle(idea.title);
    setDescription(idea.description);
    setScore(idea.score);
    setReviewNotes(idea.reviewNotes ?? '');
    setTags(idea.tags ?? []);
    setDecliningMode(false);
    setDeclineReason('');
    setTagInput('');
  }, [idea.id, idea.title, idea.description, idea.score, idea.reviewNotes, idea.tags]);

  // Load reviewer name from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setReviewerName(localStorage.getItem(REVIEWER_KEY) ?? '');
    }
  }, []);

  function handleReviewerNameChange(val: string) {
    setReviewerName(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem(REVIEWER_KEY, val);
    }
  }

  function validateFields(): boolean {
    if (!title.trim()) {
      toast.error('Title cannot be empty');
      return false;
    }
    if (!description.trim()) {
      toast.error('Description cannot be empty');
      return false;
    }
    return true;
  }

  function addTag() {
    const trimmed = tagInput.trim();
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
    }
    setTagInput('');
  }

  function removeTag(tag: string) {
    setTags(tags.filter((t) => t !== tag));
  }

  function handleSaveDraft() {
    if (!validateFields()) return;
    const now = new Date().toISOString();
    updatePrismIdea(idea.id, {
      title: title.trim(),
      description: description.trim(),
      score,
      reviewNotes,
      reviewedBy: reviewerName.trim() || undefined,
      tags,
      status: 'under-review',
      reviewedAt: now,
    });
    toast.success('Review saved');
    onOpenChange(false);
  }

  function handlePromote() {
    if (!validateFields()) return;

    const now = new Date().toISOString();
    const projectId = crypto.randomUUID();
    const portfolioId = prismPortfolio?.id ?? DEMO_PORTFOLIO_ID;

    const newProject: PrismProject = {
      id: projectId,
      portfolioId,
      name: title.trim(),
      description: description.trim(),
      stage: 'discovery',
      gateNumber: 1,
      innovationType: 'incremental',
      status: 'active',
      trl: 1,
      processVariant: 'full',
      trackType: 'commercial',
      sponsor: idea.submittedBy,
      lead: idea.submittedBy,
      teamMembers: [],
      stakeholders: [],
      prismEvaluations: [],
      gateDecisions: [],
      tags,
      canvas: {
        productDescription: description.trim(),
      },
      financials: {
        devCost: 0,
        commercializationCost: 0,
        validationCost: 0,
        feasibilityCost: 0,
        discountRate: 0.05,
        cashFlows: [],
        probabilityFeasibilitySuccess: 0.7,
        probabilityDevelopmentSuccess: 0.7,
        probabilityValidationSuccess: 0.8,
        probabilityCommercialSuccess: 0.6,
        resourcesRemaining: 0,
        resourcesRemainingUnit: 'dollars',
        pv: 0,
        ecv: 0,
      },
      createdAt: now,
      updatedAt: now,
    };

    addPrismProject(newProject);
    updatePrismIdea(idea.id, {
      title: title.trim(),
      description: description.trim(),
      score,
      reviewNotes,
      reviewedBy: reviewerName.trim() || undefined,
      tags,
      status: 'promoted',
      promotedToProjectId: projectId,
      reviewedAt: now,
    });

    toast.success('Idea promoted to pipeline');
    onOpenChange(false);
  }

  function handleDeclineConfirm() {
    if (!declineReason.trim()) {
      toast.error('Decline reason is required');
      return;
    }
    const now = new Date().toISOString();
    updatePrismIdea(idea.id, {
      status: 'declined',
      declineReason: declineReason.trim(),
      reviewedBy: reviewerName.trim() || undefined,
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-['Playfair_Display'] text-[#1e3a5f]">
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
            <label className="text-sm font-medium" htmlFor="review-title">
              Title
            </label>
            <Input
              id="review-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Idea title"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="review-description">
              Description
            </label>
            <Textarea
              id="review-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Idea description"
              rows={3}
            />
          </div>

          {/* Reviewer Name */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium" htmlFor="reviewer-name">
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
            <label className="text-sm font-medium">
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
                      ? 'bg-[#1e3a5f] hover:bg-[#1e3a5f]/90 text-white min-w-[2.25rem]'
                      : 'min-w-[2.25rem]'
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
            <label className="text-sm font-medium" htmlFor="review-notes">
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

          {/* Tags */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Tags</label>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {tags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="flex items-center gap-1 pr-1"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="rounded-full hover:bg-muted ml-0.5"
                      aria-label={`Remove tag ${tag}`}
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="Add a tag..."
                className="flex-1"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
              />
              <Button type="button" variant="outline" size="sm" onClick={addTag}>
                Add
              </Button>
            </div>
          </div>

          {/* Decline section — shown inline when decline mode is active */}
          {decliningMode && (
            <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 space-y-3">
              <label className="text-sm font-medium text-destructive" htmlFor="decline-reason">
                Reason for declining (required)
              </label>
              <Textarea
                id="decline-reason"
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                placeholder="Explain why this idea is being declined..."
                rows={2}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleDeclineConfirm}
                >
                  Confirm Decline
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDecliningMode(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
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
            className="bg-[#1e3a5f] hover:bg-[#1e3a5f]/90 text-white"
            onClick={handlePromote}
          >
            Promote to Project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
