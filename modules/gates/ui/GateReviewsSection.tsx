'use client';

import { useRef, useState, type SyntheticEvent } from 'react';
import { AlertCircle, CheckCircle2, Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import { useStore } from '@/composition/store';
import { reviewGate } from '@/modules/gates/model/decision-outcome';
import { getCanvasCompletionStatus, hasBriefRequirements } from '@/modules/prism/ui/canvas-validation';
import { GateReviewHistory } from './GateReviewHistory';
import { GateReviewForm } from './GateReviewForm';
import { DiscardDraftConfirm } from './DiscardDraftConfirm';
import { ReviewRequested } from './GateMonitor';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { allows } from '@/platform/auth/permissions';

export function GateReviewsSection({
  projectId,
  gateNumber,
  disabled = false,
}: {
  projectId: string;
  gateNumber: number;
  /** While the project form is in edit mode: its save would overwrite a decision's effect. */
  disabled?: boolean;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  // A decision moves the project: only a role with edit:projects records or undoes one (D-02, D-03).
  const canDecide = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  // Once anything is entered, a stray click outside leaves the review open, and Escape, the close
  // button or Cancel ask before the draft goes (B-18).
  const [touched, setTouched] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const openChange = (open: boolean) => {
    if (open) setTouched(false);
    if (!open && touched) setConfirmingDiscard(true);
    else setDialogOpen(open);
  };
  // Typing, or choosing a decision, an answer, a checkbox or an option.
  const touch = (event: SyntheticEvent) => {
    if (event.type === 'input' || (event.target as Element).closest('[role="radio"], [role="checkbox"], [role="option"]')) {
      setTouched(true);
    }
  };
  const title = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  // A Kill or a last Go takes New Review away, an undo its own button: focus the title, not <body>.
  const keepFocus = (event: Event, opener: HTMLElement | null) => {
    if (opener?.isConnected) return;
    event.preventDefault();
    title.current?.focus();
  };
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));
  // The form takes the open conditions to carry when it opens, so it waits for the reviews.
  const reviewsLoaded = useStore((s) => s.isGateReviewsHydrated);
  const gate = project ? reviewGate(project) : null;
  const canvasStatus = project ? getCanvasCompletionStatus(project, gate ?? gateNumber) : null;
  const briefApplies = canvasStatus !== null && hasBriefRequirements(canvasStatus);
  const showCanvasIncompleteBadge = briefApplies && !canvasStatus.complete;
  const showCanvasCompleteBadge = briefApplies && canvasStatus.complete;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div ref={title} tabIndex={-1} className="flex-1 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <SectionHeader title="Gate Reviews" className="mb-0" />
          </div>
          {showCanvasIncompleteBadge && canvasStatus && (
            <Badge
              variant="outline"
              role="status"
              className="border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <AlertCircle aria-hidden className="mr-1 h-3 w-3" />
              Brief incomplete ({canvasStatus.filled}/{canvasStatus.total})
            </Badge>
          )}
          {project?.gateReviewRequestedAt !== undefined && <ReviewRequested date={project.gateReviewRequestedAt} />}
          {showCanvasCompleteBadge && (
            <Badge
              variant="outline"
              role="status"
              className="border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <CheckCircle2 aria-hidden className="mr-1 h-3 w-3" />
              Brief complete
            </Badge>
          )}
        </div>
        {gate !== null && canDecide && (
          <Dialog open={dialogOpen} onOpenChange={openChange}>
            <DialogTrigger asChild>
              <Button ref={trigger} size="sm" variant="outline" disabled={disabled || !reviewsLoaded}>
                <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
                New Review
              </Button>
            </DialogTrigger>
            <DialogContent
              ref={content}
              className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
              onCloseAutoFocus={(event) => keepFocus(event, trigger.current)}
              onInteractOutside={(event) => {
                if (touched) event.preventDefault();
              }}
            >
              <DialogHeader>
                <DialogTitle>Gate {gate} Review</DialogTitle>
              </DialogHeader>
              <div onInput={touch} onClick={touch}>
                <GateReviewForm
                  projectId={projectId}
                  gateNumber={gate}
                  onClose={() => setDialogOpen(false)}
                  onCancel={() => openChange(false)}
                />
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
      <DiscardDraftConfirm
        open={confirmingDiscard}
        onOpenChange={setConfirmingDiscard}
        title="Discard this gate review?"
        onDiscard={() => setDialogOpen(false)}
        returnFocus={() => (content.current?.isConnected ? content.current.focus() : trigger.current?.focus())}
      />
      <GateReviewHistory projectId={projectId} disabled={disabled || !canDecide} onFocusLost={keepFocus} />
    </div>
  );
}
