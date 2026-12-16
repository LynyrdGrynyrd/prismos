'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/shared/ui/button';
import { Textarea } from '@/shared/ui/textarea';
import { FieldError } from '@/shared/components/FieldError';

interface IdeaDeclinePanelProps {
  declineReason: string;
  /** Shown under the reason and tied to it (C-06). */
  error?: string | undefined;
  onCancel: () => void;
  onConfirm: () => void;
  onDeclineReasonChange: (value: string) => void;
}

export function IdeaDeclinePanel({
  declineReason,
  error,
  onCancel,
  onConfirm,
  onDeclineReasonChange,
}: IdeaDeclinePanelProps) {
  const reason = useRef<HTMLTextAreaElement>(null);
  // The Decline button that opened the panel is gone: the reason is the next thing to fill (C-04).
  useEffect(() => reason.current?.focus(), []);

  return (
    <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 space-y-3">
      <label className="block text-sm font-medium text-destructive" htmlFor="decline-reason">
        Reason for declining (required)
      </label>
      <Textarea
        ref={reason}
        id="decline-reason"
        required
        {...(error && { 'aria-invalid': true, 'aria-describedby': 'decline-reason-error' })}
        value={declineReason}
        onChange={(event) => onDeclineReasonChange(event.target.value)}
        placeholder="Explain why this idea is being declined..."
        rows={2}
      />
      {error && (
        <FieldError id="decline-reason-error">
          {error}
        </FieldError>
      )}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={onConfirm}
        >
          Confirm Decline
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
