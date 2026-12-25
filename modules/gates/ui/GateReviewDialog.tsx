'use client';

import { useRef, useState, type ReactElement } from 'react';
import { useStore } from '@/composition/store';
import { DiscardDraftConfirm } from '@/shared/components/DiscardDraftConfirm';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shared/ui/dialog';
import { GateReviewForm } from './GateReviewForm';
import { keepDraft } from './kept-draft';

/**
 * The gate review, in a dialog wide enough for a projector to show the numbers beside the decision.
 * `trigger` is the button that opens it. A decision can take that button away: focus then goes to
 * `onFocusLost`. The dialog lives in its parent, which hears through `onOpenChange` how long to keep it.
 */
export function GateReviewDialog({
  projectId,
  gate,
  trigger,
  onOpenChange,
  onFocusLost,
}: {
  projectId: string;
  gate: number;
  trigger: ReactElement;
  onOpenChange: (open: boolean) => void;
  onFocusLost: () => void;
}) {
  const projectName = useStore((s) => s.prismProjects.find((p) => p.id === projectId)?.name);
  const member = useStore((s) => s.viewer?.id ?? null);
  const [open, setOpen] = useState(false);
  // Once anything is entered, a stray click outside leaves the review open, and Escape, the close
  // button or Cancel ask what becomes of the draft.
  const [touched, setTouched] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const show = (next: boolean) => {
    setOpen(next);
    onOpenChange(next);
  };
  const openChange = (next: boolean) => {
    if (next) setTouched(false);
    if (!next && touched) setConfirmingDiscard(true);
    else show(next);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={openChange}>
        <DialogTrigger asChild ref={opener}>
          {trigger}
        </DialogTrigger>
        <DialogContent
          ref={content}
          className="flex max-h-[95dvh] max-w-6xl flex-col gap-0 p-0"
          // Not on the first button, All met: a second Enter would answer every must-meet.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            title.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            if (opener.current?.isConnected) return;
            event.preventDefault();
            onFocusLost();
          }}
          onInteractOutside={(event) => {
            if (touched) event.preventDefault();
          }}
        >
          <DialogHeader className="px-6 pb-4 pr-12 pt-5">
            <DialogTitle ref={title} tabIndex={-1} className="self-center rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:self-start">
              Gate {gate} Review
            </DialogTitle>
            <DialogDescription>{projectName}</DialogDescription>
          </DialogHeader>
          <GateReviewForm
            projectId={projectId}
            gateNumber={gate}
            onClose={() => show(false)}
            onCancel={() => openChange(false)}
            onDirtyChange={setTouched}
          />
        </DialogContent>
      </Dialog>
      <DiscardDraftConfirm
        open={confirmingDiscard}
        onOpenChange={setConfirmingDiscard}
        title="Close this gate review?"
        description="A draft stays in this browser until you record or discard the review."
        onDiscard={() => {
          keepDraft({ projectId, member }, null);
          show(false);
        }}
        onKeep={() => show(false)}
        returnFocus={() => (content.current?.isConnected ? content.current.focus() : opener.current?.focus())}
      />
    </>
  );
}
