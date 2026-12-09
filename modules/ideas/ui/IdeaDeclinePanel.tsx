'use client';

import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface IdeaDeclinePanelProps {
  declineReason: string;
  onCancel: () => void;
  onConfirm: () => void;
  onDeclineReasonChange: (value: string) => void;
}

export function IdeaDeclinePanel({
  declineReason,
  onCancel,
  onConfirm,
  onDeclineReasonChange,
}: IdeaDeclinePanelProps) {
  return (
    <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 space-y-3">
      <label className="block text-sm font-medium text-destructive" htmlFor="decline-reason">
        Reason for declining (required)
      </label>
      <Textarea
        id="decline-reason"
        value={declineReason}
        onChange={(event) => onDeclineReasonChange(event.target.value)}
        placeholder="Explain why this idea is being declined..."
        rows={2}
      />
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
