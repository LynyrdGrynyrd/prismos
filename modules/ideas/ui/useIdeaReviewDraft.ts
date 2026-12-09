'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';

const REVIEWER_KEY = 'prismos-reviewer-name';

/** Draft state for one idea. Callers remount per idea (key={idea.id}) to start a fresh draft. */
export function useIdeaReviewDraft(idea: IdeaModel) {
  const [title, setTitle] = useState(idea.title);
  const [description, setDescription] = useState(idea.description);
  const [reviewerName, setReviewerName] = useState(() => localStorage.getItem(REVIEWER_KEY) ?? '');
  const [score, setScore] = useState<number | undefined>(idea.score);
  const [reviewNotes, setReviewNotes] = useState(idea.reviewNotes ?? '');
  const [tags, setTags] = useState<string[]>(idea.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [decliningMode, setDecliningMode] = useState(false);
  const [declineReason, setDeclineReason] = useState('');

  const handleReviewerNameChange = (value: string) => {
    setReviewerName(value);
    if (typeof window !== 'undefined') {
      localStorage.setItem(REVIEWER_KEY, value);
    }
  };

  const validateFields = () => {
    if (!title.trim()) {
      toast.error('Title cannot be empty');
      return false;
    }
    if (!description.trim()) {
      toast.error('Description cannot be empty');
      return false;
    }
    return true;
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
