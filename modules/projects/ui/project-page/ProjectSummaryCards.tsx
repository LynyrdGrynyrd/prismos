'use client';

import { useWatch } from 'react-hook-form';
import type { UseFormReturn } from 'react-hook-form';
import { Badge } from '@/shared/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { labelize } from '@/shared/lib/format-utils';
import { getStageLabel } from '@/modules/projects/model/stage-gate-linker';
import { isActiveProject, isProductProject, nextGateNumber } from '@/modules/projects/model/project-lifecycle';
import { PROCESS_VARIANT_LABELS, TRACK_TYPE_LABELS } from '@/modules/projects/model/project-labels';
import { allowedStageMoves, closingGate, stagesFor } from '@/modules/projects/model/stage-gate-map';
import type { PrismProject, StageGateStage, InnovationType, ScaleUpStage } from '@/modules/projects/model/prism-project';
import { InnovationTypeSchema, ProcessVariantSchema, TrackTypeSchema, ScaleUpStageSchema, trackFitsVariant } from '@/modules/projects/model/prism-project';
import { ProjectStatusActions } from '@/modules/projects/ui/ProjectStatusActions';
import { MrlLagFlag } from '@/modules/projects/ui/MrlLagFlag';
import { PROJECT_STATUS_TONE } from '@/modules/projects/ui/status-tone';
import { EDIT_FIELD_CLASS } from './use-project-edit-form';
import type { EditFormValues } from './use-project-edit-form';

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

/** Stage, Status, Innovation Type and Readiness: each shows its value, or its fields while editing. */
export function ProjectSummaryCards({
  project,
  isEditing,
  form,
}: {
  project: PrismProject;
  isEditing: boolean;
  form: UseFormReturn<EditFormValues>;
}) {
  const [
    watchedStage,
    watchedStatus,
    watchedProcessVariant,
    watchedInnovationType,
    watchedTrackType,
    watchedTrl,
    watchedMrl,
    watchedScaleUpStage,
  ] = useWatch({
    control: form.control,
    name: ['stage', 'status', 'processVariant', 'innovationType', 'trackType', 'trl', 'mrl', 'scaleUpStage'],
  });

  const nextGate = isActiveProject(project) ? closingGate(project.processVariant, project.stage) : null;
  const draftGateNumber = nextGateNumber(project, watchedStage, watchedProcessVariant);
  // The track picks the variant (AI adoption runs on RAPID, S-12); an AI tool has no innovation type or readiness levels.
  const product = isProductProject({ trackType: isEditing ? watchedTrackType : project.trackType });

  // Radix Select reports '' when its options change under it (they follow the track); only real values land.
  function setTrack(value: string) {
    const track = TrackTypeSchema.safeParse(value);
    if (!track.success) return;
    form.setValue('trackType', track.data);
    if (!trackFitsVariant({ trackType: track.data, processVariant: watchedProcessVariant })) {
      form.setValue('processVariant', track.data === 'ai-adoption' ? 'rapid' : 'full');
    }
  }

  function setVariant(value: string) {
    const variant = ProcessVariantSchema.safeParse(value);
    if (variant.success) form.setValue('processVariant', variant.data);
  }

  return (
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
                disabled={watchedStatus === 'killed' || watchedStatus === 'completed'}
              >
                <SelectTrigger className="h-8 text-sm" aria-label="Stage">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {/* The moves the stored stage allows, in a stage the draft variant has (RAPID has no scoping). */}
                  {allowedStageMoves(project).filter((s) => stagesFor(watchedProcessVariant).includes(s)).map((s) => (
                    <SelectItem key={s} value={s}>
                      {getStageLabel(s, watchedProcessVariant)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <span>Gate {draftGateNumber} ·</span>
                <Select
                  value={watchedProcessVariant}
                  onValueChange={setVariant}
                  disabled={!product}
                >
                  <SelectTrigger aria-label="Process variant" className="h-8 text-xs inline-flex w-auto border-0 bg-transparent px-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ProcessVariantSchema.options
                      .filter((v) => stagesFor(v).includes(watchedStage) && trackFitsVariant({ trackType: watchedTrackType, processVariant: v }))
                      .map((v) => (
                        <SelectItem key={v} value={v}>{PROCESS_VARIANT_LABELS[v]}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <span>process</span>
              </div>
            </div>
          ) : (
            <>
              <Badge variant="secondary">{getStageLabel(project.stage, project.processVariant)}</Badge>
              <p className="mt-1 text-xs text-muted-foreground">
                {/* Before its first gate (discovery) a project has passed none: "Next: Gate 1" alone (B-24). */}
                {nextGate === project.gateNumber ? (
                  <>Next: Gate {nextGate}</>
                ) : (
                  <>
                    Gate {project.gateNumber}
                    {nextGate !== null && <> &middot; Next: Gate {nextGate}</>}
                  </>
                )}{' '}
                &middot; {PROCESS_VARIANT_LABELS[project.processVariant]} process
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
          <StatusBadge tone={PROJECT_STATUS_TONE[isEditing ? watchedStatus : project.status]}>
            {labelize(isEditing ? watchedStatus : project.status)}
          </StatusBadge>
          {isEditing && (
            <div className="mt-2">
              <ProjectStatusActions
                status={watchedStatus}
                stage={watchedStage}
                killedAt={project.killedAt}
                onStatusChange={(status) => form.setValue('status', status, { shouldDirty: true })}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {product ? 'Innovation Type' : 'Track'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isEditing ? (
            <div className={EDIT_FIELD_CLASS}>
              {product && (
                <Select
                  value={watchedInnovationType}
                  onValueChange={(v) => form.setValue('innovationType', v as InnovationType)}
                >
                  <SelectTrigger aria-label="Innovation type" className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {InnovationTypeSchema.options.map((v) => (
                      <SelectItem key={v} value={v}>{labelize(v)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <Select value={watchedTrackType} onValueChange={setTrack}>
                  <SelectTrigger aria-label="Track type" className="h-8 text-xs inline-flex w-auto border-0 bg-transparent px-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {/* A track is offered where its process has the project's stage: RAPID has no scoping. */}
                    {TrackTypeSchema.options
                      .filter((t) => stagesFor(t === 'ai-adoption' ? 'rapid' : 'full').includes(watchedStage))
                      .map((v) => (
                        <SelectItem key={v} value={v}>{TRACK_TYPE_LABELS[v]}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <span>track</span>
              </div>
            </div>
          ) : (
            <>
              {product && <Badge variant="outline">{labelize(project.innovationType)}</Badge>}
              <p className={product ? 'mt-1 text-xs text-muted-foreground' : 'text-sm font-medium'}>
                {TRACK_TYPE_LABELS[project.trackType]} track
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {product && <Card>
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
              <MrlLagFlag project={project} className="mt-1" />
              {project.scaleUpStage && (
                <p className="mt-1 text-xs text-muted-foreground">Scale-up: {labelize(project.scaleUpStage)}</p>
              )}
            </>
          )}
        </CardContent>
      </Card>}
    </div>
  );
}
