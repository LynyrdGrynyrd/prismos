'use client';

import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { useStore } from '@/composition/store';
import { reviewGate } from '@/modules/gates/model/decision-outcome';
import { byRecorded } from '@/modules/gates/model/gate-review';
import { getCanvasCompletionStatus, hasBriefRequirements, isBriefComplete } from '@/modules/prism/model';
import { GateReviewDialog } from './GateReviewDialog';
import { GateReviewHistory } from './GateReviewHistory';
import { ReviewRequested } from './GateMonitor';
import { keptDraft } from './kept-draft';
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
  // A decision moves the project: only a role with edit:projects records or undoes one.
  const canDecide = useStore((s) => allows(s.viewerRole, 'edit:projects'));
  const title = useRef<HTMLDivElement>(null);
  // A Kill or a last Go takes New Review away, an undo its own button: focus the title, not <body>.
  const focusTitle = () => title.current?.focus();
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));
  // The form takes the open conditions to carry when it opens, so it waits for the reviews.
  const reviewsLoaded = useStore((s) => s.isGateReviewsHydrated);
  const gate = project ? reviewGate(project) : null;
  const latestId = useStore((s) => s.gateReviews.filter((review) => review.projectId === projectId).toSorted(byRecorded).at(-1)?.id ?? null);
  const member = useStore((s) => s.viewer?.id ?? null);
  // Read with each render: the dialog that changes it renders this section as it closes.
  const begun = gate !== null && reviewsLoaded && keptDraft({ projectId, member }, gate, latestId) !== null;
  // Recording moves the project before the write lands, and the review must outlive a refused one.
  const [reviewing, setReviewing] = useState<number | null>(null);
  const dialogGate = reviewing ?? gate;
  const canvasStatus = project ? getCanvasCompletionStatus(project, gate ?? gateNumber) : null;
  const briefApplies = canvasStatus !== null && hasBriefRequirements(canvasStatus);
  const showCanvasIncompleteBadge = briefApplies && !canvasStatus.complete;
  const showCanvasCompleteBadge = canvasStatus !== null && isBriefComplete(canvasStatus);

  return (
    <div className="space-y-3">
      <div data-tour="gate-reviews" className="flex flex-wrap items-center justify-between gap-2">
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
        {dialogGate !== null && canDecide && (
          <GateReviewDialog
            projectId={projectId}
            gate={dialogGate}
            onOpenChange={(open) => setReviewing(open ? gate : null)}
            onFocusLost={focusTitle}
            trigger={
              <Button size="sm" variant="outline" disabled={disabled || !reviewsLoaded}>
                <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
                {begun ? 'Continue Review' : 'New Review'}
              </Button>
            }
          />
        )}
      </div>
      <GateReviewHistory projectId={projectId} disabled={disabled || !canDecide} onFocusLost={focusTitle} />
    </div>
  );
}
