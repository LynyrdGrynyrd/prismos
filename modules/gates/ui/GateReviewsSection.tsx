'use client';

import { useRef, useState } from 'react';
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
import { getCanvasCompletionStatus, hasBriefRequirements, isBriefComplete } from '@/modules/prism/model';
import { GateReviewHistory } from './GateReviewHistory';
import { GateReviewForm } from './GateReviewForm';
import { DiscardDraftConfirm } from '@/shared/components/DiscardDraftConfirm';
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
  /** The gate under review while the dialog is open. Recording moves the project before the write lands, and the dialog must outlive a refused one. */
  const [reviewing, setReviewing] = useState<number | null>(null);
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
    else setReviewing(open ? gate : null);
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
  const shownGate = reviewing ?? gate;
  const canvasStatus = project ? getCanvasCompletionStatus(project, gate ?? gateNumber) : null;
  const briefApplies = canvasStatus !== null && hasBriefRequirements(canvasStatus);
  const showCanvasIncompleteBadge = briefApplies && !canvasStatus.complete;
  const showCanvasCompleteBadge = canvasStatus !== null && isBriefComplete(canvasStatus);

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
              className="border-warning/40 bg-warning/10 text-warning"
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
              className="border-success/40 bg-success/10 text-success"
            >
              <CheckCircle2 aria-hidden className="mr-1 h-3 w-3" />
              Brief complete for Gate {gate ?? gateNumber}
            </Badge>
          )}
        </div>
        {shownGate !== null && canDecide && (
          <Dialog open={reviewing !== null} onOpenChange={openChange}>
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
                <DialogTitle>Gate {shownGate} Review</DialogTitle>
              </DialogHeader>
              <GateReviewForm
                projectId={projectId}
                gateNumber={shownGate}
                onClose={() => setReviewing(null)}
                onCancel={() => openChange(false)}
                onDirtyChange={setTouched}
              />
            </DialogContent>
          </Dialog>
        )}
      </div>
      <DiscardDraftConfirm
        open={confirmingDiscard}
        onOpenChange={setConfirmingDiscard}
        title="Discard this gate review?"
        onDiscard={() => setReviewing(null)}
        returnFocus={() => (content.current?.isConnected ? content.current.focus() : trigger.current?.focus())}
      />
      <GateReviewHistory projectId={projectId} disabled={disabled || !canDecide} onFocusLost={keepFocus} />
    </div>
  );
}
