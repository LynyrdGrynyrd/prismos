'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';

/**
 * Asks before unsaved edits are thrown away. Keep editing goes back to the form;
 * Discard, in the destructive style, runs `onDiscard`. A form whose draft outlives it passes `onKeep`. Opened from Escape, a close button, Cancel or
 * a link, so it has no trigger: `returnFocus` says where focus goes as it closes.
 */
export function DiscardDraftConfirm({
  open,
  onOpenChange,
  title,
  description = 'What you entered is not saved.',
  onDiscard,
  onKeep,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  onDiscard: () => void;
  onKeep?: () => void;
  returnFocus?: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (!returnFocus) return;
          event.preventDefault();
          returnFocus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>
            Discard
          </AlertDialogAction>
          {onKeep && <AlertDialogAction onClick={onKeep}>Keep draft</AlertDialogAction>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
