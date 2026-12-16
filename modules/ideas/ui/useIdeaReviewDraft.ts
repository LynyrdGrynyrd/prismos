'use client';

import { useState } from 'react';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { REVIEWER_NAME_KEY } from '@/platform/storage/client-storage';

/** A review field that can be invalid; the dialog shows its error under it (C-06). */
export type ReviewField = 'title' | 'description' | 'declineReason';
export type ReviewErrors = Partial<Record<ReviewField, string>>;

/** Draft state for one idea. Callers remount per idea (key={idea.id}) to start a fresh draft. */
export function useIdeaReviewDraft(idea: IdeaModel) {
  const [title, setTitle] = useState(idea.title);
  const [description, setDescription] = useState(idea.description);
  const [reviewerName, setReviewerName] = useState(() => localStorage.getItem(REVIEWER_NAME_KEY) ?? '');
  // The review scores in whole numbers; an older decimal score shows as the nearest one (C-10).
  const [score, setScore] = useState<number | undefined>(idea.score === undefined ? undefined : Math.round(idea.score));
  const [reviewNotes, setReviewNotes] = useState(idea.reviewNotes ?? '');
  const [tags, setTags] = useState<string[]>(idea.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [decliningMode, setDecliningMode] = useState(false);
  // A reopened idea keeps its earlier reason: declining again starts from it (C-09).
  const [declineReason, setDeclineReason] = useState(idea.declineReason ?? '');
  const [errors, setErrors] = useState<ReviewErrors>({});

  const handleReviewerNameChange = (value: string) => {
    setReviewerName(value);
    if (typeof window !== 'undefined') {
      localStorage.setItem(REVIEWER_NAME_KEY, value);
    }
  };

  /**
   * Checks the fields a save writes, and the decline reason when declining. Keeps each error for
   * its field and returns the first invalid field, or null when all are valid.
   */
  const validateFields = (declining = false): ReviewField | null => {
    const next: ReviewErrors = {};
    if (!title.trim()) next.title = 'Title cannot be empty.';
    if (!description.trim()) next.description = 'Description cannot be empty.';
    if (declining && !declineReason.trim()) next.declineReason = 'Decline reason is required.';
    setErrors(next);
    return (['title', 'description', 'declineReason'] as const).find((field) => next[field]) ?? null;
  };

  const addTag = () => {
    const trimmed = tagInput.trim();
    if (trimmed && !tags.includes(trimmed)) {
      setTags([...tags, trimmed]);
    }
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter((candidate) => candidate !== tag));
  };

  return {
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
  };
}
