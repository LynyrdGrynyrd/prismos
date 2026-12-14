'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/composition/store';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Label } from '@/shared/ui/label';
import type { IdeaModel } from '@/modules/ideas/model/idea-model';
import { focusPageHeading } from '@/shared/lib/focus';
import { authClient } from '@/platform/auth/auth-client';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';

type Field = 'title' | 'description' | 'submittedBy' | 'score';
type FieldErrors = Partial<Record<Field, string>>;

/** Each field's input id, in form order; its error is `${id}-error`. */
const FIELD_IDS: Record<Field, string> = {
  title: 'idea-title',
  description: 'idea-description',
  submittedBy: 'idea-submitted-by',
  score: 'idea-score',
};

/** Ties a field to its error (C-06): announced with the field, and marked invalid. */
function errorProps(field: Field, errors: FieldErrors) {
  return errors[field]
    ? { 'aria-invalid': true, 'aria-describedby': `${FIELD_IDS[field]}-error` }
    : {};
}

interface SubmitIdeaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SubmitIdeaModal(props: SubmitIdeaModalProps) {
  return isAuthEnabled() ? <SignedInSubmitIdeaModal {...props} /> : <SubmitIdeaDialog {...props} signedInName={null} />;
}

/** In DB mode the signed-in member submits under their own name, not a typed one (D-27). */
function SignedInSubmitIdeaModal(props: SubmitIdeaModalProps) {
  const { data: session } = authClient.useSession();
  const name = session?.user ? session.user.name || session.user.email : null;
  return <SubmitIdeaDialog {...props} signedInName={name} />;
}

function SubmitIdeaDialog({ open, onOpenChange, signedInName }: SubmitIdeaModalProps & { signedInName: string | null }) {
  const addPrismIdea = useStore((s) => s.addPrismIdea);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submittedBy, setSubmittedBy] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [scoreRaw, setScoreRaw] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const opener = useRef<HTMLElement | null>(null);
  const submitter = signedInName ?? submittedBy;

  /** Shows each error under its field and focuses the first invalid one. */
  function validate(): boolean {
    const next: FieldErrors = {};
    if (!title.trim()) next.title = 'Title is required.';
    if (!description.trim()) next.description = 'Description is required.';
    if (!submitter.trim()) next.submittedBy = 'Submitted By is required.';
    if (scoreRaw !== '') {
      const n = Number(scoreRaw);
      // Whole numbers, the scale Review Idea scores on (C-10).
      if (!Number.isInteger(n) || n < 0 || n > 10) next.score = 'Score must be a whole number from 0 to 10.';
    }
    setErrors(next);
    const first = (Object.keys(FIELD_IDS) as Field[]).find((field) => next[field]);
    if (first) document.getElementById(FIELD_IDS[first])?.focus();
    return first === undefined;
  }

  function handleSubmit() {
    if (!validate()) return;

    const now = new Date().toISOString();
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const idea: IdeaModel = {
      id: crypto.randomUUID(),
      title: title.trim(),
      description: description.trim(),
      submittedBy: submitter.trim(),
      submittedAt: now,
      status: 'submitted',
      ...(tags.length > 0 ? { tags } : {}),
      ...(scoreRaw !== '' ? { score: Number(scoreRaw) } : {}),
      createdAt: now,
      updatedAt: now,
    };

    addPrismIdea(idea);
    toast.success('Idea submitted');
    handleClose();
  }

  function handleClose() {
    setTitle('');
    setDescription('');
    setSubmittedBy('');
    setTagsRaw('');
    setScoreRaw('');
    setErrors({});
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className="sm:max-w-lg"
        aria-describedby={undefined}
        onOpenAutoFocus={() => {
          // Runs before the dialog moves focus, so this is still the button that opened it.
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          // The dialog has no trigger, so Radix has nothing to return focus to (C-04).
          event.preventDefault();
          if (opener.current?.isConnected) opener.current.focus();
          else focusPageHeading();
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-display text-navy-800 dark:text-slate-100">
            Submit an Idea
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="idea-title">
              Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="idea-title"
              required
              {...errorProps('title', errors)}
              placeholder="e.g., Self-Healing Pipeline Liner"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            {errors.title && (
              <p id="idea-title-error" className="text-xs text-destructive">{errors.title}</p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="idea-description">
              Description <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="idea-description"
              required
              {...errorProps('description', errors)}
              placeholder="Describe the idea and the problem it solves..."
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            {errors.description && (
              <p id="idea-description-error" className="text-xs text-destructive">{errors.description}</p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="idea-submitted-by">
              Submitted By <span className="text-destructive">*</span>
            </Label>
            <Input
              id="idea-submitted-by"
              required
              {...errorProps('submittedBy', errors)}
              placeholder="Your name"
              value={submitter}
              readOnly={signedInName !== null}
              onChange={(e) => setSubmittedBy(e.target.value)}
            />
            {errors.submittedBy && (
              <p id="idea-submitted-by-error" className="text-xs text-destructive">{errors.submittedBy}</p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="idea-tags">Tags (optional, comma-separated)</Label>
            <Input
              id="idea-tags"
              placeholder="e.g., materials, sustainability, cost-reduction"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="idea-score">Initial Score 0-10 (optional)</Label>
            <Input
              id="idea-score"
              {...errorProps('score', errors)}
              type="number"
              min={0}
              max={10}
              step={1}
              placeholder="e.g., 7"
              value={scoreRaw}
              onChange={(e) => setScoreRaw(e.target.value)}
            />
            {errors.score && (
              <p id="idea-score-error" className="text-xs text-destructive">{errors.score}</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            className="bg-navy-800 hover:bg-navy-800/90 text-white"
          >
            Submit Idea
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
