'use client';

import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Label } from '@/shared/ui/label';
import { DiscardDraftConfirm } from '@/shared/components/DiscardDraftConfirm';
import { NO_VALUE, formatDate } from '@/shared/lib/format-utils';
import { useStore } from '@/composition/store';
import { ProjectCanvas } from '@/modules/prism/ui/ProjectCanvas';
import { ProjectCharterCard } from '@/modules/prism/ui/ProjectCharterCard';
import { GateReviewsSection } from '@/modules/gates/ui/GateReviewsSection';
import { GateMonitorPanel } from '@/modules/gates/ui/GateMonitor';
import { PostLaunchBanner } from '@/modules/gates/ui/PostLaunchBanner';
import { PostLaunchReviewForm } from '@/modules/gates/ui/PostLaunchReviewForm';
import { PostLaunchReviews } from '@/modules/gates/ui/PostLaunchReviews';
import { CustomerQualificationCard } from '@/modules/qualification/ui/CustomerQualificationCard';
import { RiskRegisterCard } from '@/modules/projects/ui/risks/RiskRegisterCard';
import { BudgetVarianceCard } from '@/modules/projects/ui/BudgetVarianceCard';
import { TtmTimelineBar } from '@/modules/projects/ui/TtmTimelineBar';
import { TeamMemberEditor } from '@/modules/projects/ui/TeamMemberEditor';
import { ProjectHeader } from '@/modules/projects/ui/ProjectHeader';
import { ProjectNotFound } from '@/modules/projects/ui/ProjectNotFound';
import { PROJECT_NAME_MAX, isActiveProject, type PrismProject } from '@/modules/projects/model';
import { flushQueuedPrismProjectWrites } from '@/modules/projects/state';
import { ProjectSummaryCards } from './ProjectSummaryCards';
import { ProjectScoreCards } from './ProjectScoreCards';
import { ProjectTagsCard } from './ProjectTagsCard';
import { ProjectDangerZone } from './ProjectDangerZone';
import { EDIT_FIELD_CLASS, required, useProjectEditForm, type EditFormValues } from './use-project-edit-form';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { allows } from '@/platform/auth/permissions';
import { FieldError } from '@/shared/components/FieldError';
import { changesBetween, type Patch } from '@/shared/lib/patch';

/** The edit form's values as the project stores them. */
function projectPatch(values: EditFormValues): Patch<PrismProject> {
  return {
    name: values.name.trim(),
    description: values.description,
    stage: values.stage,
    status: values.status,
    innovationType: values.innovationType,
    processVariant: values.processVariant,
    trackType: values.trackType,
    trl: values.trl,
    mrl: values.mrl,
    scaleUpStage: values.scaleUpStage,
    sponsor: values.sponsor.trim(),
    lead: values.lead.trim(),
    teamMembers: values.teamMembers,
    nextGateDate: values.nextGateDate || undefined,
    targetLaunchDate: values.targetLaunchDate || undefined,
    // An emptied list saves as not set, like the dates.
    endMarkets: values.endMarkets.length > 0 ? values.endMarkets : undefined,
    sustainability: values.sustainability.length > 0 ? values.sustainability : undefined,
    lcaStatus: values.lcaStatus,
    okrIds: values.okrIds.length > 0 ? values.okrIds : undefined,
    keyResultIds: values.keyResultIds.length > 0 ? values.keyResultIds : undefined,
  };
}

export function ProjectDetailView({ projectId }: { projectId: string }) {
  const project = useStore((state) =>
    state.prismProjects.find((p) => p.id === projectId),
  );
  const updatePrismProject = useStore((state) => state.updatePrismProject);
  const psModel = useStore((state) => state.portfolioSettings.psModel);
  // Edit and the post-launch review change the project, which the API takes from edit:projects only (D-02).
  const canEdit = useStore((state) => allows(state.viewerRole, 'edit:projects'));
  const finalReviewDone = useStore((state) =>
    state.postLaunchReviews.some((review) => review.projectId === projectId && review.reviewType === 'final'),
  );

  const [postLaunchReviewOpen, setPostLaunchReviewOpen] = useState(false);

  const { form, openedWith, isEditing, startEditing, stopEditing, editButtonRef, leaveTo, leave, stay } = useProjectEditForm(project);
  const { errors } = form.formState;
  const watchedTeamMembers = useWatch({ control: form.control, name: 'teamMembers' });

  if (!project) return <ProjectNotFound />;

  const onSave = form.handleSubmit((values) => {
    // Only what this edit changed: another tab may have saved the rest since the form opened.
    updatePrismProject(project.id, changesBetween(projectPatch(openedWith()), projectPatch(values)));
    stopEditing();
    // Say so once the save is through; a refused one says why itself (D-04).
    void flushQueuedPrismProjectWrites().then((saved) => {
      if (saved) toast.success('Project updated');
    });
  });

  return (
    <div className="space-y-6">
      {/* aria-live region for mode changes */}
      <div aria-live="polite" className="sr-only">
        {isEditing ? 'Editing project' : 'Viewing project'}
      </div>

      <ProjectHeader
        project={project}
        current="overview"
        actions={
          isEditing ? (
            <>
              <Button size="sm" onClick={onSave}>
                Save
              </Button>
              <Button variant="ghost" size="sm" onClick={stopEditing}>
                Cancel
              </Button>
            </>
          ) : canEdit && (
            <Button ref={editButtonRef} variant="ghost" size="sm" onClick={startEditing} aria-label="Edit project">
              <Pencil className="h-4 w-4 mr-1" />
              Edit
            </Button>
          )
        }
      />

      {isEditing ? (
        <div className={EDIT_FIELD_CLASS}>
          <Label htmlFor="edit-name" className="text-xs text-muted-foreground mb-1 block">
            Project Name
          </Label>
          <Input
            id="edit-name"
            // Editing just started here, so the caret goes to the first field.
            autoFocus
            className="text-2xl font-bold h-auto py-1 border-0 bg-transparent px-0"
            maxLength={PROJECT_NAME_MAX}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? 'edit-name-error' : undefined}
            {...form.register('name', required('Name is required'))}
          />
          {errors.name && (
            <FieldError id="edit-name-error">
              {errors.name.message}
            </FieldError>
          )}
          <Label htmlFor="edit-description" className="text-xs text-muted-foreground mt-2 mb-1 block">
            Description
          </Label>
          <Textarea
            id="edit-description"
            className="text-sm border-0 bg-transparent px-0 resize-none"
            rows={2}
            {...form.register('description')}
          />
        </div>
      ) : (
        project.description && <p className="text-sm text-muted-foreground">{project.description}</p>
      )}

      {canEdit && !isEditing && project.stage === 'post-launch' && isActiveProject(project) && !finalReviewDone && (
        <PostLaunchBanner onOpenReview={() => setPostLaunchReviewOpen(true)} />
      )}
      {/* Outside the banner's condition: a Final review removes the banner, and the form must still close (B-09). */}
      <PostLaunchReviewForm projectId={projectId} open={postLaunchReviewOpen} onOpenChange={setPostLaunchReviewOpen} />

      <ProjectSummaryCards project={project} isEditing={isEditing} form={form} />

      <GateMonitorPanel project={project} />

      {/* PRISM & Financial summary */}
      <ProjectScoreCards project={project} psModel={psModel} />

      {/* Budget & TTM */}
      <div className="grid gap-4 md:grid-cols-2">
        <BudgetVarianceCard project={project} />
        <Card>
          <CardHeader className="pb-2">
            <SectionHeader title="Time to Market" className="mb-0" />
          </CardHeader>
          <CardContent>
            <TtmTimelineBar projectId={project.id} />
          </CardContent>
        </Card>
      </div>

      <CustomerQualificationCard projectId={project.id} />

      <RiskRegisterCard projectId={project.id} />

      {/* Team info */}
      <Card>
        <CardHeader>
          <SectionHeader title="Team" className="mb-0" />
        </CardHeader>
        <CardContent className="space-y-2">
          {isEditing ? (
            <div className={EDIT_FIELD_CLASS + ' space-y-3'}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="edit-sponsor" className="text-xs text-muted-foreground mb-1 block">
                    Sponsor
                  </Label>
                  <Input
                    id="edit-sponsor"
                    className="h-8 text-sm"
                    aria-invalid={errors.sponsor ? true : undefined}
                    aria-describedby={errors.sponsor ? 'edit-sponsor-error' : undefined}
                    {...form.register('sponsor', required('Sponsor is required'))}
                  />
                  {errors.sponsor && (
                    <FieldError id="edit-sponsor-error" className="mt-1">
                      {errors.sponsor.message}
                    </FieldError>
                  )}
                </div>
                <div>
                  <Label htmlFor="edit-lead" className="text-xs text-muted-foreground mb-1 block">
                    Lead
                  </Label>
                  <Input
                    id="edit-lead"
                    className="h-8 text-sm"
                    aria-invalid={errors.lead ? true : undefined}
                    aria-describedby={errors.lead ? 'edit-lead-error' : undefined}
                    {...form.register('lead', required('Lead is required'))}
                  />
                  {errors.lead && (
                    <FieldError id="edit-lead-error" className="mt-1">
                      {errors.lead.message}
                    </FieldError>
                  )}
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground mb-2 block">Team Members</Label>
                <TeamMemberEditor
                  members={watchedTeamMembers}
                  onChange={(m) => form.setValue('teamMembers', m)}
                />
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm">
                <span className="font-medium">Sponsor:</span> {project.sponsor}
              </p>
              <p className="text-sm">
                <span className="font-medium">Lead:</span> {project.lead}
              </p>
              {project.teamMembers.length > 0 && (
                <p className="text-sm">
                  <span className="font-medium">Team:</span>{' '}
                  {project.teamMembers.map((m) => m.name).join(', ')}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Key Dates */}
      <Card>
        <CardHeader className="pb-2">
          <SectionHeader title="Key Dates" className="mb-0" />
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <div className={EDIT_FIELD_CLASS + ' grid grid-cols-2 gap-3'}>
              <div>
                <Label htmlFor="edit-next-gate" className="text-xs text-muted-foreground mb-1 block">
                  Next Gate Review
                </Label>
                <Input
                  id="edit-next-gate"
                  type="date"
                  className="h-8 text-sm"
                  {...form.register('nextGateDate')}
                />
              </div>
              <div>
                <Label htmlFor="edit-launch-date" className="text-xs text-muted-foreground mb-1 block">
                  Target Launch Date
                </Label>
                <Input
                  id="edit-launch-date"
                  type="date"
                  className="h-8 text-sm"
                  {...form.register('targetLaunchDate')}
                />
              </div>
            </div>
          ) : (
            <div className="flex gap-6 text-sm">
              <div>
                <span className="font-medium">Next Gate Review:</span>{' '}
                {project.nextGateDate
                  ? formatDate(project.nextGateDate)
                  : <span className="text-muted-foreground">{NO_VALUE}</span>}
              </div>
              <div>
                <span className="font-medium">Target Launch:</span>{' '}
                {project.targetLaunchDate
                  ? formatDate(project.targetLaunchDate)
                  : <span className="text-muted-foreground">{NO_VALUE}</span>}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ProjectTagsCard project={project} isEditing={isEditing} form={form} />

      <PostLaunchReviews projectId={project.id} disabled={isEditing} />

      {/* Gate Reviews */}
      <GateReviewsSection projectId={project.id} gateNumber={project.gateNumber} disabled={isEditing} />

      {/* Project Canvas */}
      <ProjectCanvas projectId={project.id} />

      {/* Project Charter (PDMA Investment Case) */}
      <ProjectCharterCard projectId={project.id} />

      {/* Destructive zone — edit mode only */}
      {isEditing && <ProjectDangerZone project={project} />}

      <DiscardDraftConfirm
        open={leaveTo !== null}
        onOpenChange={(open) => !open && stay()}
        title="Discard unsaved changes?"
        onDiscard={leave}
      />
    </div>
  );
}
