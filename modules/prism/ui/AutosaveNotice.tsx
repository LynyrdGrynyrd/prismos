'use client';

import { STATUS_TONE } from '@/shared/components/status-tone';
import { cn } from '@/shared/lib/utils';
import { NO_VALUE } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';

const { Icon: WarningIcon, callout, text: warningText } = STATUS_TONE.warning;

/** Why a text card is not saving itself right now; nothing while it is. */
export function AutosaveNotice({ card, clashing, retrying }: { card: 'brief' | 'charter'; clashing: boolean; retrying: boolean }) {
  if (!clashing && !retrying) return null;
  return (
    <p role={clashing ? 'alert' : 'status'} className={cn('flex items-center gap-2 rounded-md border p-3 text-sm', callout)}>
      <WarningIcon className={cn('h-4 w-4 shrink-0', warningText)} aria-hidden="true" />
      {clashing ? `Someone else changed this ${card}. It is not saved until you choose.` : 'Not saved yet. Trying again.'}
    </p>
  );
}

/** The text someone else saved in a field, beside what is typed there, with the choice between them. */
export function TheirVersion({ label, text, onKeepMine, onUseTheirs }: { label: string; text: string; onKeepMine: () => void; onUseTheirs: () => void }) {
  return (
    <div role="group" aria-label={`Their version: ${label}`} className={cn('flex min-w-0 flex-col gap-2 rounded-md border p-3', callout)}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Their version</p>
      <p className="whitespace-pre-wrap break-words text-sm">{text.trim() === '' ? NO_VALUE : text}</p>
      <div className="mt-auto flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" aria-label={`Keep mine: ${label}`} onClick={onKeepMine}>
          Keep mine
        </Button>
        <Button type="button" size="sm" variant="outline" aria-label={`Use theirs: ${label}`} onClick={onUseTheirs}>
          Use theirs
        </Button>
      </div>
    </div>
  );
}
