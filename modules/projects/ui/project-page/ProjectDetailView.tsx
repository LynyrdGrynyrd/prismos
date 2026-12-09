'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calculator,
  ClipboardList,
  Info,
  Pencil,
  Printer,
} from 'lucide-react';
import { useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Label } from '@/shared/ui/label';
import { useStore } from '@/composition/store';
import { ProjectCanvas } from '@/modules/prism/ui/ProjectCanvas';
import { ProjectCharterCard } from '@/modules/prism/ui/ProjectCharterCard';
import { GateReviewsSection } from '@/modules/gates/ui/GateReviewsSection';
import { PostLaunchBanner } from '@/modules/gates/ui/PostLaunchBanner';
import { PostLaunchReviewForm } from '@/modules/gates/ui/PostLaunchReviewForm';
import { CustomerQualificationCard } from '@/modules/qualification/ui/CustomerQualificationCard';
import { BudgetVarianceCard } from '@/modules/projects/ui/BudgetVarianceCard';
import { TtmTimelineBar } from '@/modules/projects/ui/TtmTimelineBar';
import { TeamMemberEditor } from '@/modules/projects/ui/TeamMemberEditor';
import { ProjectSummaryCards } from './ProjectSummaryCards';
import { ProjectScoreCards } from './ProjectScoreCards';
import { ProjectTagsCard } from './ProjectTagsCard';
import { ProjectDangerZone } from './ProjectDangerZone';
import { EDIT_FIELD_CLASS, useProjectEditForm } from './use-project-edit-form';

export function ProjectDetailView({ projectId }: { projectId: string }) {
  const router = useRouter();
  const project = useStore((state) =>
    state.prismProjects.find((p) => p.id === projectId),
  );
  const updatePrismProject = useStore((state) => state.updatePrismProject);

  const [isEditing, setIsEditing] = useState(false);
  const [postLaunchReviewOpen, setPostLaunchReviewOpen] = useState(false);

  const form = useProjectEditForm(project, isEditing);
  const watchedTeamMembers = useWatch({ control: form.control, name: 'teamMembers' });

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Info className="h-10 w-10 text-muted-foreground mb-3" />
        <p className="text-lg font-semibold">Project Not Found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          The project you are looking for does not exist or has been removed.
        </p>
        <Button variant="outline" className="mt-4" onClick={() => router.push('/pipeline')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Pipeline
        </Button>
      </div>
    );
  }

  const onSave = form.handleSubmit((values) => {
    const patch: Parameters<typeof updatePrismProject>[1] = {
      name: values.name,
      description: values.description,
      stage: values.stage,
      status: values.status,
      innovationType: values.innovationType,
      processVariant: values.processVariant,
      trackType: values.trackType,
      trl: values.trl,
      mrl: values.mrl,
      scaleUpStage: values.scaleUpStage,
      sponsor: values.sponsor,
      lead: values.lead,
      teamMembers: values.teamMembers,
      nextGateDate: values.nextGateDate || undefined,
      targetLaunchDate: values.targetLaunchDate || undefined,
      // An emptied list saves as not set, like the dates.
      endMarkets: values.endMarkets.length > 0 ? values.endMarkets : undefined,
      sustainability: values.sustainability.length > 0 ? values.sustainability : undefined,
      okrIds: values.okrIds.length > 0 ? values.okrIds : undefined,
    };
    updatePrismProject(project.id, patch);
    setIsEditing(false);
    toast.success('Project updated');
  });

  return (
    <div className="space-y-6">
      {/* aria-live region for mode changes */}
      <div aria-live="polite" className="sr-only">
        {isEditing ? 'Editing project' : 'Viewing project'}
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-64 flex-1">
          <Button
            variant="ghost"
            size="sm"
            className="mb-2 -ml-2"
            onClick={() => router.push('/pipeline')}
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            Pipeline
          </Button>
          {isEditing ? (
            <div className={EDIT_FIELD_CLASS}>
              <Label htmlFor="edit-name" className="text-xs text-muted-foreground mb-1 block">
                Project Name
              </Label>
              <Input
                id="edit-name"
                className="text-2xl font-bold h-auto py-1 border-0 bg-transparent px-0 focus-visible:ring-0"
                {...form.register('name')}
              />
              <Label htmlFor="edit-description" className="text-xs text-muted-foreground mt-2 mb-1 block">
                Description
              </Label>
              <Textarea
                id="edit-description"
                className="text-sm border-0 bg-transparent px-0 focus-visible:ring-0 resize-none"
                rows={2}
                {...form.register('description')}
              />
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-bold tracking-tight">{project.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{project.description}</p>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 sm:mt-8">
          {isEditing ? (
            <>
              <Button
                size="sm"
                className="bg-navy-800 text-white hover:bg-navy-800/90"
                onClick={onSave}
              >
                Save
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/pipeline/${project.id}/one-pager`}>
                  <Printer className="h-4 w-4 mr-1" aria-hidden="true" />
                  One-pager
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(true)}
                aria-label="Edit project"
              >
                <Pencil className="h-4 w-4 mr-1" />
                Edit
              </Button>
            </>
          )}
        </div>
      </div>

      {project.stage === 'post-launch' && !project.postLaunchReviewComplete && (
        <>
          <PostLaunchBanner onOpenReview={() => setPostLaunchReviewOpen(true)} />
          <PostLaunchReviewForm
            projectId={projectId}
            open={postLaunchReviewOpen}
            onOpenChange={setPostLaunchReviewOpen}
          />
        </>
      )}

      <ProjectSummaryCards project={project} isEditing={isEditing} form={form} />

      {/* PRISM & Financial summary */}
      <ProjectScoreCards project={project} />

      {/* Budget & TTM */}
      <div className="grid gap-4 md:grid-cols-2">
        <BudgetVarianceCard projectId={project.id} />
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Time to Market
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TtmTimelineBar projectId={project.id} />
          </CardContent>
        </Card>
      </div>

      <CustomerQualificationCard projectId={project.id} />

      {/* Team info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Team
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {isEditing ? (
            <div className={EDIT_FIELD_CLASS + ' space-y-3'}>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="edit-sponsor" className="text-xs text-muted-foreground mb-1 block">
                    Sponsor
                  </Label>
                  <Input id="edit-sponsor" className="h-8 text-sm" {...form.register('sponsor')} />
                </div>
                <div>
                  <Label htmlFor="edit-lead" className="text-xs text-muted-foreground mb-1 block">
                    Lead
                  </Label>
                  <Input id="edit-lead" className="h-8 text-sm" {...form.register('lead')} />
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
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Key Dates
          </CardTitle>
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
                  ? new Date(project.nextGateDate).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
                  : <span className="text-muted-foreground">Not set</span>}
              </div>
              <div>
                <span className="font-medium">Target Launch:</span>{' '}
                {project.targetLaunchDate
                  ? new Date(project.targetLaunchDate).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
                  : <span className="text-muted-foreground">Not set</span>}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ProjectTagsCard project={project} isEditing={isEditing} form={form} />

      {/* Gate Reviews */}
      <GateReviewsSection projectId={project.id} gateNumber={project.gateNumber} />

      {/* Project Canvas */}
      <ProjectCanvas projectId={project.id} />

      {/* Project Charter (PDMA Investment Case) */}
      <ProjectCharterCard projectId={project.id} />

      {/* Navigation links */}
      <div className="grid gap-4 md:grid-cols-2">
        <Link href={`/pipeline/${project.id}/prism`}>
          <div className="rounded-lg border-2 border-border p-4 hover:border-navy-800 transition-colors cursor-pointer">
            <ClipboardList className="h-6 w-6 mb-2 text-navy-800 dark:text-slate-100" />
            <p className="font-semibold">PRISM Scoring</p>
            <p className="text-sm text-muted-foreground">Score all 7 criteria with discrete 1-10 buttons</p>
          </div>
        </Link>
        <Link href={`/pipeline/${project.id}/financials`}>
          <div className="rounded-lg border-2 border-border p-4 hover:border-navy-800 transition-colors cursor-pointer">
            <Calculator className="h-6 w-6 mb-2 text-navy-800 dark:text-slate-100" />
            <p className="font-semibold">Financial Modeling</p>
            <p className="text-sm text-muted-foreground">ECV calculation with gate-specific formulas</p>
          </div>
        </Link>
      </div>

      {/* Destructive zone — edit mode only */}
      {isEditing && <ProjectDangerZone project={project} />}
    </div>
  );
}
