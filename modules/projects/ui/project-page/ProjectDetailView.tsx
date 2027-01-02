'use client';

import { useState, type ReactNode } from 'react';
import { IdeaHandoff } from '@/modules/ideas/ui/IdeaHandoff';
import { Pencil } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { DiscardDraftConfirm } from '@/shared/components/DiscardDraftConfirm';
import { useStore } from '@/composition/store';
import { effectiveIndustryPreset, industryFeatures } from '@/modules/portfolio/model';
import { ProjectCanvas } from '@/modules/prism/ui/ProjectCanvas';
import { ProjectCharterCard } from '@/modules/prism/ui/ProjectCharterCard';
import { GateReviewsSection } from '@/modules/gates/ui/GateReviewsSection';
import { GateMonitorPanel } from '@/modules/gates/ui/GateMonitor';
import { PostLaunchReviewForm } from '@/modules/gates/ui/PostLaunchReviewForm';
import { PostLaunchReviews } from '@/modules/gates/ui/PostLaunchReviews';
import { CustomerQualificationCard } from '@/modules/qualification/ui/CustomerQualificationCard';
import { DeliverablesCard } from '@/modules/projects/ui/DeliverablesCard';
import { RiskRegisterCard } from '@/modules/projects/ui/risks/RiskRegisterCard';
import { BudgetVarianceCard } from '@/modules/projects/ui/BudgetVarianceCard';
import { ProjectHeader } from '@/modules/projects/ui/ProjectHeader';
import { ProjectNotFound } from '@/modules/projects/ui/ProjectNotFound';
import { ProjectBand } from './ProjectBand';
import { PrismHighlights } from './PrismHighlights';
import { ProjectEditForm } from './ProjectEditForm';
import { ProjectFacts } from './ProjectFacts';
import { ProjectSchedule } from './ProjectSchedule';
import { RefusedEditAlert } from './RefusedEditAlert';
import { useProjectEditForm } from './use-project-edit-form';
import { allows } from '@/platform/auth/permissions';

/** `agentChanges`: what AI agents changed in the project, which the page hands in (modules import no composition UI). */
export function ProjectDetailView({ projectId, agentChanges }: { projectId: string; agentChanges?: ReactNode }) {
  const project = useStore((state) =>
    state.prismProjects.find((p) => p.id === projectId),
  );
  const psModel = useStore((state) => state.portfolioSettings.psModel);
  const preset = useStore((state) => effectiveIndustryPreset(state.portfolioSettings));
  const features = industryFeatures(preset);
  // Edit and the post-launch review change the project, which the API takes from edit:projects only.
  const canEdit = useStore((state) => allows(state.viewerRole, 'edit:projects'));

  const [postLaunchReviewOpen, setPostLaunchReviewOpen] = useState(false);

  const { form, onSave, refused, hasDraft, isEditing, startEditing, stopEditing, editButtonRef, leaveTo, leave, stay } = useProjectEditForm(project, canEdit);

  if (!project) return <ProjectNotFound />;

  return (
    <div className="flex flex-col gap-4">
      {/* aria-live region for mode changes */}
      <div aria-live="polite" className="sr-only">
        {isEditing ? 'Editing project' : 'Viewing project'}
      </div>

      <ProjectHeader
        project={project}
        current="overview"
        actions={
          !isEditing && canEdit && (
            <Button ref={editButtonRef} variant="ghost" size="sm" onClick={() => startEditing()} aria-label="Edit project">
              <Pencil className="h-4 w-4 mr-1" />
              Edit
            </Button>
          )
        }
      />

      {hasDraft && (
        <p role="status" className="text-sm text-muted-foreground">
          {isEditing ? 'Draft restored. Save to apply these changes or Cancel to discard them.' : 'Unsaved changes in this tab. Choose Edit to resume.'}
        </p>
      )}

      {isEditing ? (
        <>
          {refused && <RefusedEditAlert refused={refused} />}
          <ProjectEditForm project={project} form={form} onSave={onSave} onCancel={stopEditing} />
        </>
      ) : (
        // Its parts lay out by this width in rem, so enlarged text counts as a narrower screen.
        <div className="@container flex flex-col gap-4">
          {project.description && <p className="max-w-4xl text-sm text-muted-foreground">{project.description}</p>}
          <IdeaHandoff projectId={project.id} />
          <ProjectBand project={project} onEdit={startEditing} onPostLaunchReview={() => setPostLaunchReviewOpen(true)} />

          {/* What happens on the project, beside what is known about it. */}
          <div className="grid items-start gap-4 @min-[60rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-4">
              <GateMonitorPanel project={project} />
              <PostLaunchReviews projectId={project.id} />
              <GateReviewsSection projectId={project.id} gateNumber={project.gateNumber} />
              <DeliverablesCard project={project} />
              <RiskRegisterCard projectId={project.id} />
              {agentChanges}
              {features.customerQualification && <CustomerQualificationCard projectId={project.id} />}
              <BudgetVarianceCard project={project} />
              {/* Long documents, closed until asked for: open, they are half the page. */}
              <ProjectCanvas projectId={project.id} defaultOpen={false} />
              <ProjectCharterCard projectId={project.id} defaultOpen={false} />
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <ProjectSchedule project={project} />
              <ProjectFacts project={project} />
              <PrismHighlights project={project} psModel={psModel} />
            </div>
          </div>
        </div>
      )}
      {/* Outside the banner's condition: a Final review removes the banner, and the form must still close. */}
      <PostLaunchReviewForm projectId={projectId} open={postLaunchReviewOpen} onOpenChange={setPostLaunchReviewOpen} />

      <DiscardDraftConfirm
        open={leaveTo !== null}
        onOpenChange={(open) => !open && stay()}
        title="Discard unsaved changes?"
        onDiscard={leave}
      />
    </div>
  );
}
