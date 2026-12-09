'use client';

import { useState, useEffect, useId } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calculator,
  Check,
  ClipboardList,
  Info,
  Pencil,
  Plus,
  Printer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { StatusBadge } from '@/shared/components/StatusBadge';
import type { StatusTone } from '@/shared/components/StatusBadge';
import { ProjectStatusActions } from './ProjectStatusActions';
import { TeamMemberEditor } from './TeamMemberEditor';
import { useStore } from '@/composition/store';
import { labelize, formatCurrencyShort } from '@/shared/lib/format-utils';
import { END_MARKET_LABELS, SUSTAINABILITY_LABELS } from '@/modules/projects/model/project-labels';
import { getStageLabel } from '@/modules/projects/model/stage-gate-linker';
import { nextGateNumber } from '@/modules/projects/model/project-lifecycle';
import type { PrismProjectStatus, StageGateStage, PrismTeamMember, InnovationType, ProcessVariant, TrackType, ScaleUpStage, EndMarket, SustainabilityAttribute } from '@/modules/projects/model/prism-project';
import { StageGateStageSchema, InnovationTypeSchema, ProcessVariantSchema, TrackTypeSchema, ScaleUpStageSchema, EndMarketSchema, SustainabilityAttributeSchema } from '@/modules/projects/model/prism-project';
import { ProjectCanvas } from '@/modules/prism/ui/ProjectCanvas';
import { ProjectCharterCard } from '@/modules/prism/ui/ProjectCharterCard';
import { getCanvasCompletionStatus } from '@/modules/prism/ui/canvas-validation';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { PRISM_CRITERIA } from '@/modules/prism/model';
import { GateReviewHistory } from '@/modules/gates/ui/GateReviewHistory';
import { PostLaunchBanner } from '@/modules/gates/ui/PostLaunchBanner';
import { PostLaunchReviewForm } from '@/modules/gates/ui/PostLaunchReviewForm';
import { GateReviewForm } from '@/modules/gates/ui/GateReviewForm';
import { BudgetVarianceCard } from './BudgetVarianceCard';
import { TtmTimelineBar } from './TtmTimelineBar';
import { CustomerQualificationCard } from '@/modules/qualification/ui/CustomerQualificationCard';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';

const STATUS_TONE_MAP: Record<PrismProjectStatus, StatusTone> = {
  active: 'success',
  'on-hold': 'neutral',
  killed: 'danger',
  completed: 'success',
  'red-flag': 'warning',
};

const TRL_DESCRIPTIONS = [
  { level: 1, label: 'Basic principles observed' },
  { level: 2, label: 'Concept formulated' },
  { level: 3, label: 'Proof of concept' },
  { level: 4, label: 'Lab validation' },
  { level: 5, label: 'Relevant environment validation' },
  { level: 6, label: 'Prototype demo' },
  { level: 7, label: 'System prototype in operational environment' },
  { level: 8, label: 'System complete and qualified' },
  { level: 9, label: 'Proven in operation' },
];

/**
 * @see U.S. Department of Defense, Manufacturing Readiness Level (MRL) Deskbook.
 * @see docs/research/sources/trl-dod-mrl-irl-definitions.md
 */
const MRL_DESCRIPTIONS = [
  { level: 1, label: 'Basic manufacturing implications identified' },
  { level: 2, label: 'Manufacturing concepts identified' },
  { level: 3, label: 'Manufacturing proof of concept developed' },
  { level: 4, label: 'Capability to produce in lab environment' },
  { level: 5, label: 'Prototype components in production-relevant environment' },
  { level: 6, label: 'Prototype system in production-relevant environment' },
  { level: 7, label: 'Systems in production-representative environment' },
  { level: 8, label: 'Pilot line demonstrated; ready for low-rate production' },
  { level: 9, label: 'Low-rate production demonstrated' },
  { level: 10, label: 'Full-rate production demonstrated' },
];

/** Select items need a non-empty value; this one stands for an unset optional field. */
const NOT_SET = 'not-set';

const EDIT_FIELD_CLASS =
  'bg-amber-50/20 ring-1 ring-amber-200/50 rounded-md px-3 py-2 dark:bg-amber-950/10 dark:ring-amber-800/30';

interface EditFormValues {
  name: string;
  description: string;
  stage: StageGateStage;
  status: PrismProjectStatus;
  innovationType: InnovationType;
  processVariant: ProcessVariant;
  trackType: TrackType;
  trl: number;
  mrl?: number | undefined;
  scaleUpStage?: ScaleUpStage | undefined;
  sponsor: string;
  lead: string;
  teamMembers: PrismTeamMember[];
  nextGateDate: string;
  targetLaunchDate: string;
  endMarkets: EndMarket[];
  sustainability: SustainabilityAttribute[];
  okrIds: string[];
}

/**
 * One row of tags as toggle buttons. Keeps the options' order, and keeps
 * selected values that are not among the options (an OKR since removed).
 */
function TagToggles<T extends string>({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  selected: T[];
  onChange: (next: T[]) => void;
}) {
  const labelId = useId();
  const rank = (value: T) => options.findIndex((o) => o.value === value);
  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="mb-1 text-xs text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const on = selected.includes(option.value);
          return (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={on ? 'default' : 'outline'}
              aria-pressed={on}
              className="h-7 rounded-full px-3 text-xs"
              onClick={() =>
                onChange(
                  (on ? selected.filter((v) => v !== option.value) : [...selected, option.value]).sort(
                    (a, b) => rank(a) - rank(b),
                  ),
                )
              }
            >
              {on && <Check className="mr-1 h-3 w-3" aria-hidden="true" />}
              {option.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

const END_MARKET_OPTIONS = EndMarketSchema.options.map((value) => ({ value, label: END_MARKET_LABELS[value] }));
const SUSTAINABILITY_OPTIONS = SustainabilityAttributeSchema.options.map((value) => ({
  value,
  label: SUSTAINABILITY_LABELS[value],
}));

function GateReviewsSection({
  projectId,
  gateNumber,
}: {
  projectId: string;
  gateNumber: number;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const project = useStore((s) => s.prismProjects.find((p) => p.id === projectId));
  const canvasStatus = project ? getCanvasCompletionStatus(project, gateNumber) : null;
  const showCanvasIncompleteBadge =
    canvasStatus?.scope === 'commercial-full' && !canvasStatus.complete;
  const showCanvasCompleteBadge =
    canvasStatus?.scope === 'commercial-full' && canvasStatus.complete;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Gate Reviews
          </h2>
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
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline">
              <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
              New Review
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Gate {gateNumber} Review</DialogTitle>
            </DialogHeader>
            <GateReviewForm
              projectId={projectId}
              gateNumber={gateNumber}
              onClose={() => setDialogOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>
      <GateReviewHistory projectId={projectId} />
    </div>
  );
}

export function ProjectDetailView({ projectId }: { projectId: string }) {
  const router = useRouter();
  const project = useStore((state) =>
    state.prismProjects.find((p) => p.id === projectId),
  );
  const updatePrismProject = useStore((state) => state.updatePrismProject);
  const deletePrismProject = useStore((state) => state.deletePrismProject);
  const okrs = useStore((state) => state.portfolioSettings.okrs) ?? [];

  const [isEditing, setIsEditing] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [postLaunchReviewOpen, setPostLaunchReviewOpen] = useState(false);

  const form = useForm<EditFormValues>({
    defaultValues: project
      ? {
          name: project.name,
          description: project.description,
          stage: project.stage,
          status: project.status,
          innovationType: project.innovationType,
          processVariant: project.processVariant,
          trackType: project.trackType,
          trl: project.trl,
          mrl: project.mrl,
          scaleUpStage: project.scaleUpStage,
          sponsor: project.sponsor,
          lead: project.lead,
          teamMembers: project.teamMembers,
          nextGateDate: project.nextGateDate ?? '',
          targetLaunchDate: project.targetLaunchDate ?? '',
          endMarkets: project.endMarkets ?? [],
          sustainability: project.sustainability ?? [],
          okrIds: project.okrIds ?? [],
        }
      : {},
  });

  useEffect(() => {
    if (isEditing && project) {
      form.reset({
        name: project.name,
        description: project.description,
        stage: project.stage,
        status: project.status,
        innovationType: project.innovationType,
        processVariant: project.processVariant,
        trackType: project.trackType,
        trl: project.trl,
        mrl: project.mrl,
        scaleUpStage: project.scaleUpStage,
        sponsor: project.sponsor,
        lead: project.lead,
        teamMembers: project.teamMembers,
        nextGateDate: project.nextGateDate ?? '',
        targetLaunchDate: project.targetLaunchDate ?? '',
        endMarkets: project.endMarkets ?? [],
        sustainability: project.sustainability ?? [],
        okrIds: project.okrIds ?? [],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing]);

  const isDirty = form.formState.isDirty;
  useEffect(() => {
    if (!isEditing || !isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isEditing, isDirty]);

  const [
    watchedStage,
    watchedStatus,
    watchedTeamMembers,
    watchedProcessVariant,
    watchedInnovationType,
    watchedTrackType,
    watchedTrl,
    watchedMrl,
    watchedScaleUpStage,
    watchedEndMarkets,
    watchedSustainability,
    watchedOkrIds,
  ] = useWatch({
    control: form.control,
    name: [
      'stage', 'status', 'teamMembers', 'processVariant', 'innovationType', 'trackType',
      'trl', 'mrl', 'scaleUpStage', 'endMarkets', 'sustainability', 'okrIds',
    ],
  });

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

  const latestEval =
    project.prismEvaluations.length > 0
      ? project.prismEvaluations[project.prismEvaluations.length - 1]
      : null;

  const top3Scores = latestEval
    ? Object.entries(latestEval.calculations.mainScores as Record<string, number>)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
    : [];

  const draftGateNumber = nextGateNumber(project, watchedStage);

  function applyDraftStatusPatch(patch: Partial<Parameters<typeof updatePrismProject>[1]>) {
    if (patch.stage !== undefined) {
      form.setValue('stage', patch.stage as StageGateStage, { shouldDirty: true });
    }
    if (patch.status !== undefined) {
      form.setValue('status', patch.status as PrismProjectStatus, { shouldDirty: true });
    }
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

      {/* Summary cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Stage
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isEditing ? (
              <div className={EDIT_FIELD_CLASS}>
                <Select
                  value={watchedStage}
                  onValueChange={(v) => form.setValue('stage', v as StageGateStage)}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {StageGateStageSchema.options.map((s) => (
                      <SelectItem key={s} value={s}>
                        {getStageLabel(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <span>Gate {draftGateNumber} ·</span>
                  <Select
                    value={watchedProcessVariant}
                    onValueChange={(v) => form.setValue('processVariant', v as ProcessVariant)}
                  >
                    <SelectTrigger className="h-6 text-xs inline-flex w-auto border-0 bg-transparent px-0 focus:ring-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ProcessVariantSchema.options.map((v) => (
                        <SelectItem key={v} value={v}>{labelize(v)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span>process</span>
                </div>
              </div>
            ) : (
              <>
                <Badge variant="secondary">{labelize(project.stage)}</Badge>
                <p className="mt-1 text-xs text-muted-foreground">
                  Gate {project.gateNumber} &middot; {labelize(project.processVariant)} process
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <StatusBadge tone={STATUS_TONE_MAP[isEditing ? watchedStatus : project.status]}>
              {labelize(isEditing ? watchedStatus : project.status)}
            </StatusBadge>
            {isEditing && (
              <div className="mt-2">
                <ProjectStatusActions
                  stage={watchedStage}
                  status={watchedStatus}
                  killedAt={project.killedAt}
                  onUpdate={applyDraftStatusPatch}
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Innovation Type
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isEditing ? (
              <div className={EDIT_FIELD_CLASS}>
                <Select
                  value={watchedInnovationType}
                  onValueChange={(v) => form.setValue('innovationType', v as InnovationType)}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {InnovationTypeSchema.options.map((v) => (
                      <SelectItem key={v} value={v}>{labelize(v)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <Select
                    value={watchedTrackType}
                    onValueChange={(v) => form.setValue('trackType', v as TrackType)}
                  >
                    <SelectTrigger className="h-6 text-xs inline-flex w-auto border-0 bg-transparent px-0 focus:ring-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TrackTypeSchema.options.map((v) => (
                        <SelectItem key={v} value={v}>{labelize(v)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span>track</span>
                </div>
              </div>
            ) : (
              <>
                <Badge variant="outline">{labelize(project.innovationType)}</Badge>
                <p className="mt-1 text-xs text-muted-foreground">
                  {labelize(project.trackType)} track
                </p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Readiness
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isEditing ? (
              <div className={`${EDIT_FIELD_CLASS} flex flex-col gap-2`}>
                <div>
                  <Label htmlFor="edit-trl" className="text-xs text-muted-foreground mb-1 block">
                    TRL (Technology Readiness Level, 1-9)
                  </Label>
                  <Select
                    value={String(watchedTrl)}
                    onValueChange={(v) => form.setValue('trl', Number(v))}
                  >
                    <SelectTrigger id="edit-trl" className="h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TRL_DESCRIPTIONS.map(({ level, label }) => (
                        <SelectItem key={level} value={String(level)}>
                          <span className="font-medium">TRL {level}</span>
                          <span className="text-muted-foreground ml-1.5">— {label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="edit-mrl" className="text-xs text-muted-foreground mb-1 block">
                    MRL (Manufacturing Readiness Level, 1-10)
                  </Label>
                  <Select
                    value={watchedMrl === undefined ? NOT_SET : String(watchedMrl)}
                    onValueChange={(v) =>
                      form.setValue('mrl', v === NOT_SET ? undefined : Number(v), { shouldDirty: true })
                    }
                  >
                    <SelectTrigger id="edit-mrl" className="h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NOT_SET}>Not set</SelectItem>
                      {MRL_DESCRIPTIONS.map(({ level, label }) => (
                        <SelectItem key={level} value={String(level)}>
                          <span className="font-medium">MRL {level}</span>
                          <span className="text-muted-foreground ml-1.5">— {label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="edit-scale-up" className="text-xs text-muted-foreground mb-1 block">
                    Scale-up stage
                  </Label>
                  <Select
                    value={watchedScaleUpStage ?? NOT_SET}
                    onValueChange={(v) =>
                      form.setValue('scaleUpStage', v === NOT_SET ? undefined : (v as ScaleUpStage), { shouldDirty: true })
                    }
                  >
                    <SelectTrigger id="edit-scale-up" className="h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NOT_SET}>Not set</SelectItem>
                      {ScaleUpStageSchema.options.map((stage) => (
                        <SelectItem key={stage} value={stage}>{labelize(stage)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ) : (
              <>
                <p className="text-2xl font-bold">
                  {project.mrl === undefined ? `TRL ${project.trl}` : `TRL ${project.trl} · MRL ${project.mrl}`}
                </p>
                {project.scaleUpStage && (
                  <p className="mt-1 text-xs text-muted-foreground">Scale-up: {labelize(project.scaleUpStage)}</p>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* PRISM & Financial summary */}
      {latestEval && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  PRISM Score
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-5xl font-black text-navy-800 dark:text-slate-100">
                  {latestEval.calculations.totalScore.toFixed(1)}
                </p>
                <p className="text-xs text-muted-foreground">out of 100</p>
                {top3Scores.length > 0 && (
                  <div className="mt-3 space-y-1">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Top Strengths</p>
                    {top3Scores.map(([key, val]) => {
                      const criterion = PRISM_CRITERIA.find(c => c.id === key);
                      return (
                        <div key={key} className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">{criterion?.name ?? key}</span>
                          <span className="font-semibold tabular-nums">{(val as number).toFixed(1)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Ps (Probability of Success)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-black">
                  {latestEval.calculations.ps.toFixed(0)}%
                </p>
                <p className="text-xs text-muted-foreground italic">
                  Approximation based on published validation data (Cooper, 2025)
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  ECV
                </CardTitle>
              </CardHeader>
              <CardContent>
                {project.financials.ecv === null ? (
                  <>
                    <p className="text-4xl font-black text-muted-foreground">--</p>
                    <p className="text-xs text-muted-foreground">Gate 1: scorecard only</p>
                  </>
                ) : (
                  <>
                    <p
                      className={`inline-flex items-center gap-1 text-4xl font-black ${project.financials.ecv >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}
                    >
                      {project.financials.ecv >= 0 ? (
                        <TrendingUp className="h-5 w-5" aria-label="positive ECV" />
                      ) : (
                        <TrendingDown className="h-5 w-5" aria-label="negative ECV" />
                      )}
                      {formatCurrencyShort(project.financials.ecv)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Gate {project.gateNumber} formula
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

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

      {/* Markets & Goals */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Markets &amp; Goals
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <div className={EDIT_FIELD_CLASS + ' flex flex-col gap-3'}>
              <TagToggles
                label="End markets"
                options={END_MARKET_OPTIONS}
                selected={watchedEndMarkets}
                onChange={(next) => form.setValue('endMarkets', next, { shouldDirty: true })}
              />
              <TagToggles
                label="Sustainability"
                options={SUSTAINABILITY_OPTIONS}
                selected={watchedSustainability}
                onChange={(next) => form.setValue('sustainability', next, { shouldDirty: true })}
              />
              {okrs.length > 0 && (
                <TagToggles
                  label="OKRs"
                  options={okrs.map((okr) => ({ value: okr.id, label: okr.objective }))}
                  selected={watchedOkrIds}
                  onChange={(next) => form.setValue('okrIds', next, { shouldDirty: true })}
                />
              )}
            </div>
          ) : (
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
              {[
                { term: 'End markets', values: (project.endMarkets ?? []).map((m) => END_MARKET_LABELS[m]) },
                { term: 'Sustainability', values: (project.sustainability ?? []).map((a) => SUSTAINABILITY_LABELS[a]) },
                ...(okrs.length > 0
                  ? [{ term: 'OKRs', values: okrs.filter((okr) => project.okrIds?.includes(okr.id)).map((okr) => okr.objective) }]
                  : []),
              ].map(({ term, values }) => (
                <div key={term} className="contents">
                  <dt className="font-medium">{term}</dt>
                  <dd>
                    {values.length > 0 ? values.join(' · ') : <span className="text-muted-foreground">Not set</span>}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </CardContent>
      </Card>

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
      {isEditing && (
        <div className="bg-red-50/40 border border-red-200/60 rounded-lg p-4 mt-6 dark:bg-red-950/20 dark:border-red-800/30">
          <p className="text-sm font-semibold text-red-700 dark:text-red-400 mb-1">Danger Zone</p>
          <p className="text-xs text-muted-foreground mb-3">
            Permanently delete this project and all its evaluations. This cannot be undone.
          </p>
          <AlertDialog onOpenChange={() => setDeleteConfirmText('')}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" className="border border-red-600">
                Delete Project
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete &ldquo;{project.name}&rdquo;?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete the project and all associated evaluations and financial data. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="px-1 py-2 space-y-2">
                <Label htmlFor="delete-confirm">
                  Type <span className="font-mono font-semibold">{project.name}</span> to confirm
                </Label>
                <Input
                  id="delete-confirm"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={project.name}
                />
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  disabled={deleteConfirmText.trim() !== project.name.trim()}
                  onClick={async () => {
                    try {
                      deletePrismProject(project.id);
                      toast.success('Project deleted');
                      router.push('/pipeline');
                    } catch {
                      toast.error('Failed to delete project');
                    }
                  }}
                >
                  Delete Project
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );
}
