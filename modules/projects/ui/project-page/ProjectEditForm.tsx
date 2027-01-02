'use client';

import { useStore } from '@/composition/store';
import { effectiveIndustryPreset, industryFeatures } from '@/modules/portfolio/model';
import { hasGateHold } from '@/modules/gates/model';
import { useGateReviews } from '@/modules/gates/ui/GateConditions';
import { useRef, type ReactNode } from 'react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { FieldError } from '@/shared/components/FieldError';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { YEAR_ERROR, hasLikelyYear, labelize } from '@/shared/lib/format-utils';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import {
  gatesAhead,
  getStageLabel,
  InnovationTypeSchema,
  isActiveProject,
  isProductProject,
  MARKET_NEWNESS_CHOICES,
  PROCESS_VARIANT_LABELS,
  PROJECT_NAME_MAX,
  stagesFor,
  TECHNOLOGY_NEWNESS_CHOICES,
  TRACK_TYPE_LABELS,
  trackFitsVariant,
  type PrismProject,
} from '@/modules/projects/model';
import { MarketNewnessSchema, ProcessVariantSchema, ScaleUpStageSchema, TechnologyNewnessSchema, TrackTypeSchema } from '@/modules/projects/model/prism-project';
import { allowedStageMoves } from '@/modules/projects/model/stage-gate-map';
import { MRL_DESCRIPTIONS, TRL_DESCRIPTIONS } from '@/modules/projects/model/trl';
import { KillReasonField } from '@/modules/projects/ui/KillReasonField';
import { ProjectStatusActions } from '@/modules/projects/ui/ProjectStatusActions';
import { ProjectStatusBadge } from '@/modules/projects/ui/ProjectStatusBadge';
import { StakeholderEditor } from '@/modules/projects/ui/StakeholderEditor';
import { TeamMemberEditor } from '@/modules/projects/ui/TeamMemberEditor';
import { ProjectDangerZone } from './ProjectDangerZone';
import { ProjectTagFields } from './ProjectTagFields';
import type { EditFormValues } from './use-project-edit-form';

/** Select items need a non-empty value; this one stands for an unset optional field. */
const NOT_SET = 'not-set';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="p-4 md:p-6">
        <SectionHeader title={title} />
        {children}
      </CardContent>
    </Card>
  );
}

/** A labelled control; its error is `${id}-error`. */
function Field({ id, label, error, className, children }: { id: string; label: string; error?: string | undefined; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <Label htmlFor={id} className="mb-1 block text-xs text-muted-foreground">
        {label}
      </Label>
      {children}
      {error && (
        <FieldError id={`${id}-error`} className="mt-1">
          {error}
        </FieldError>
      )}
    </div>
  );
}

const likelyYear = (day: string) => hasLikelyYear(day) || YEAR_ERROR;
const gateKey = (gate: number) => `gate${gate as 1 | 2 | 3 | 4 | 5}` as const;

const invalid = (id: string, error: string | undefined) => (error ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {});

/** A Select over `options`. With `optional` it can go back to "Not set", which `onChange` gets as undefined. */
function SelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  optional = false,
  disabled = false,
}: {
  id: string;
  label: string;
  value: T | undefined;
  options: readonly { value: T; label: string }[];
  onChange: (value: T | undefined) => void;
  optional?: boolean;
  disabled?: boolean;
}) {
  return (
    <Field id={id} label={label}>
      <Select
        value={value ?? NOT_SET}
        disabled={disabled}
        // Radix reports '' when its options change under it: only a listed value lands.
        onValueChange={(next) => {
          const option = options.find((o) => o.value === next);
          if (option || (optional && next === NOT_SET)) onChange(option?.value);
        }}
      >
        <SelectTrigger id={id} className="h-9 text-left text-sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {optional && <SelectItem value={NOT_SET}>Not set</SelectItem>}
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

const choices = <T extends string>(values: readonly T[], label: (value: T) => string) => values.map((value) => ({ value, label: label(value) }));
const INNOVATION_TYPES = choices(InnovationTypeSchema.options, labelize);
const TECHNOLOGY = choices(TechnologyNewnessSchema.options, (value) => TECHNOLOGY_NEWNESS_CHOICES[value]);
const MARKET = choices(MarketNewnessSchema.options, (value) => MARKET_NEWNESS_CHOICES[value]);
const SCALE_UP = choices(ScaleUpStageSchema.options, labelize);
const TRLS = TRL_DESCRIPTIONS.map(({ level, label }) => ({ value: String(level), label: `TRL ${level} — ${label}` }));
const MRLS = MRL_DESCRIPTIONS.map(({ level, label }) => ({ value: String(level), label: `MRL ${level} — ${label}` }));

/**
 * Every field a person can set on a project, in one form that takes the place of the page while it is
 * open. Each control's id is `edit-` and the name `editHref` links by.
 */
export function ProjectEditForm({
  project,
  form,
  onSave,
  onCancel,
}: {
  project: PrismProject;
  form: UseFormReturn<EditFormValues>;
  onSave: () => void;
  onCancel: () => void;
}) {
  const actions = useRef<HTMLDivElement>(null);
  const { errors } = form.formState;
  const { reviews, hydrated } = useGateReviews();
  const preset = useStore((state) => effectiveIndustryPreset(state.portfolioSettings));
  const features = industryFeatures(preset);
  const failed = useStore((state) => state.loadFailures.includes('gateReviews'));
  const held = hasGateHold(project, reviews);
  const locked = held || (project.status === 'on-hold' && (!hydrated || failed));
  // Not the text fields, which keep their own value: typing in one renders nothing else.
  const [stage, status, killReason, processVariant, trackType, innovationType, technologyNewness, marketNewness, trl, mrl, scaleUpStage, teamMembers, stakeholders] =
    useWatch({
      control: form.control,
      name: [
        'stage',
        'status',
        'killReason',
        'processVariant',
        'trackType',
        'innovationType',
        'technologyNewness',
        'marketNewness',
        'trl',
        'mrl',
        'scaleUpStage',
        'teamMembers',
        'stakeholders',
      ],
    });
  const set: UseFormReturn<EditFormValues>['setValue'] = (name, value) => form.setValue(name, value, { shouldDirty: true });

  // The track picks the variant (AI adoption runs on RAPID); an AI tool has no innovation type, newness or readiness levels.
  const product = isProductProject({ trackType });
  const active = isActiveProject({ status });
  const gates = active ? gatesAhead(processVariant, stage) : [];

  /** A text that must hold more than spaces, unless the project came without one, as a promoted idea does its sponsor. */
  const kept = (stored: string, message: string) => ({ validate: (value: string) => value.trim() !== '' || stored === '' || message });

  return (
    <div
      data-editing
      className="flex flex-col gap-4"
      onFocusCapture={({ target, currentTarget }) => {
        // Browsers consider a field underneath a sticky element to be in view.
        // Wait for their scroll, then check the actual overlap. Ignore portaled dialogs.
        if (!currentTarget.contains(target)) return;
        requestAnimationFrame(() => {
          const bar = actions.current;
          if (!bar || document.activeElement !== target || bar.contains(target)) return;
          const field = target.getBoundingClientRect();
          const footer = bar.getBoundingClientRect();
          if (field.top < footer.bottom && field.bottom > footer.top) {
            target.scrollIntoView({ block: 'center' });
          }
        });
      }}
    >
      <Section title="Project">
        <div className="flex flex-col gap-4">
          <Field id="edit-name" label="Project Name" error={errors.name?.message}>
            <Input
              id="edit-name"
              className="text-base font-semibold"
              maxLength={PROJECT_NAME_MAX}
              {...invalid('edit-name', errors.name?.message)}
              {...form.register('name', kept('set', 'Name is required'))}
            />
          </Field>
          <Field id="edit-description" label="Description">
            <Textarea id="edit-description" rows={2} {...form.register('description')} />
          </Field>
        </div>
      </Section>

      <Section title="Stage and Status">
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            id="edit-stage"
            label="Stage"
            value={stage}
            // The moves the stored stage allows, in a stage the draft variant has (RAPID has no scoping).
            options={choices(allowedStageMoves(project).filter((s) => stagesFor(processVariant).includes(s)), (s) => getStageLabel(s, processVariant))}
            onChange={(next) => next && set('stage', next)}
            disabled={!active || locked}
          />
          <div>
            <p className="mb-1 text-xs text-muted-foreground">Status</p>
            <div id="edit-status" tabIndex={-1} className="flex flex-wrap items-center gap-2 rounded-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
              <ProjectStatusBadge status={status} killReason={killReason} />
              <ProjectStatusActions
                status={status}
                stage={stage}
                killedAt={project.killedAt}
                gateHold={held ? 'recorded' : locked ? 'unknown' : 'none'}
                onStatusChange={(next, reason) => {
                  set('status', next);
                  set('killReason', reason);
                }}
              />
            </div>
            {status === 'killed' && (
              <div className="mt-4">
                <KillReasonField value={killReason ?? null} onChange={(reason) => set('killReason', reason)} labelClass="text-xs text-muted-foreground" />
              </div>
            )}
          </div>
        </div>
      </Section>

      <Section title="Classification">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SelectField
            id="edit-track"
            disabled={locked}
            label="Track type"
            value={trackType}
            // A track is offered where its process has the project's stage: RAPID has no scoping.
            options={choices(
              TrackTypeSchema.options.filter((t) => stagesFor(t === 'ai-adoption' ? 'rapid' : 'full').includes(stage)),
              (t) => TRACK_TYPE_LABELS[t],
            )}
            onChange={(track) => {
              if (!track) return;
              set('trackType', track);
              if (!trackFitsVariant({ trackType: track, processVariant })) {
                set('processVariant', track === 'ai-adoption' ? 'rapid' : 'full');
              }
            }}
          />
          <SelectField
            id="edit-process"
            label="Process variant"
            value={processVariant}
            options={choices(
              ProcessVariantSchema.options.filter(
                (v) => stagesFor(v).includes(stage) && trackFitsVariant({ trackType, processVariant: v }),
              ),
              (v) => PROCESS_VARIANT_LABELS[v],
            )}
            onChange={(variant) => variant && set('processVariant', variant)}
            disabled={!product || locked}
          />
          {product && (
            <>
              <SelectField
                id="edit-innovation-type"
                label="Innovation type"
                value={innovationType}
                options={INNOVATION_TYPES}
                onChange={(type) => type && set('innovationType', type)}
              />
              <SelectField
                id="edit-technology-newness"
                label="Technology newness"
                value={technologyNewness}
                options={TECHNOLOGY}
                onChange={(value) => set('technologyNewness', value)}
                optional
              />
              <SelectField
                id="edit-market-newness"
                label="Market newness"
                value={marketNewness}
                options={MARKET}
                onChange={(value) => set('marketNewness', value)}
                optional
              />
              <SelectField
                id="edit-trl"
                label="TRL (Technology Readiness Level, 1-9)"
                value={trl === undefined ? undefined : String(trl)}
                options={TRLS}
                onChange={(value) => set('trl', value === undefined ? undefined : Number(value))}
                optional
              />
              {features.mrl && (
                <SelectField
                  id="edit-mrl"
                  label="MRL (Manufacturing Readiness Level, 1-10)"
                  value={mrl === undefined ? undefined : String(mrl)}
                  options={MRLS}
                  onChange={(value) => set('mrl', value === undefined ? undefined : Number(value))}
                  optional
                />
              )}
              {features.scaleUp && (
                <SelectField
                  id="edit-scale-up"
                  label="Scale-up stage"
                  value={scaleUpStage}
                  options={SCALE_UP}
                  onChange={(value) => set('scaleUpStage', value)}
                  optional
                />
              )}
            </>
          )}
        </div>
      </Section>

      <Section title="People">
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="edit-sponsor" label="Sponsor" error={errors.sponsor?.message}>
              <Input
                id="edit-sponsor"
                className="h-9"
                {...invalid('edit-sponsor', errors.sponsor?.message)}
                {...form.register('sponsor', kept(project.sponsor, 'Sponsor is required'))}
              />
            </Field>
            <Field id="edit-lead" label="Lead" error={errors.lead?.message}>
              <Input
                id="edit-lead"
                className="h-9"
                {...invalid('edit-lead', errors.lead?.message)}
                {...form.register('lead', kept(project.lead, 'Lead is required'))}
              />
            </Field>
          </div>
          <div role="group" aria-label="Team members">
            <p className="mb-2 text-xs text-muted-foreground">Team members</p>
            <TeamMemberEditor members={teamMembers} onChange={(members) => set('teamMembers', members)} />
          </div>
          <div role="group" aria-label="Stakeholders">
            <p className="mb-2 text-xs text-muted-foreground">Stakeholders</p>
            <StakeholderEditor stakeholders={stakeholders} onChange={(next) => set('stakeholders', next)} />
          </div>
        </div>
      </Section>

      <Section title="Dates">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field id="edit-start-date" label="Start Date" error={errors.startDate?.message}>
            <Input id="edit-start-date" type="date" className="h-9" {...invalid('edit-start-date', errors.startDate?.message)} {...form.register('startDate', { validate: likelyYear })} />
          </Field>
          <Field id="edit-next-gate" label="Next Gate Review" error={errors.nextGateDate?.message}>
            <Input id="edit-next-gate" type="date" className="h-9" {...invalid('edit-next-gate', errors.nextGateDate?.message)} {...form.register('nextGateDate', { validate: likelyYear })} />
          </Field>
          <Field id="edit-launch-date" label="Target Launch Date" error={errors.targetLaunchDate?.message}>
            <Input
              id="edit-launch-date"
              type="date"
              className="h-9"
              {...invalid('edit-launch-date', errors.targetLaunchDate?.message)}
              {...form.register('targetLaunchDate', {
                validate: {
                  likelyYear,
                  afterStart: (launch, { startDate }) => !launch || !startDate || launch >= startDate || 'The launch is before the start date',
                },
              })}
            />
          </Field>
          {gates.map((gate, i) => {
            // The first one also answers to `gate-dates`, for a link that needs any of them.
            const id = i === 0 ? 'edit-gate-dates' : `edit-gate-${gate}-date`;
            const key = gateKey(gate);
            const error = errors.gateDates?.[key]?.message;
            return (
              <Field key={gate} id={id} label={`Gate ${gate} Planned For`} error={error}>
                <Input
                  id={id}
                  type="date"
                  className="h-9"
                  {...invalid(id, error)}
                  {...form.register(`gateDates.${key}`, {
                    validate: {
                      likelyYear,
                      inOrder: (day, { gateDates }) => {
                        const late = day && gates.slice(0, i).findLast((earlier) => gateDates[gateKey(earlier)] > day);
                        return !late || `Gate ${gate} is planned before Gate ${late}`;
                      },
                    },
                  })}
                />
              </Field>
            );
          })}
        </div>
      </Section>

      <Section title={product ? 'Markets & Goals' : 'Goals'}>
        <ProjectTagFields product={product} form={form} />
      </Section>

      {product && (
        <Section title="Customer Evidence">
          <Field id="edit-customer-evidence" label="What customers said or did, with who and when">
            <Textarea id="edit-customer-evidence" rows={4} {...form.register('vocEvidenceNotes')} />
          </Field>
        </Section>
      )}

      {/* At short heights the full page is needed for the field and its label. */}
      <div ref={actions} className="[@media(min-height:30rem)]:sticky bottom-0 z-10 -mx-4 flex flex-wrap gap-2 border-t bg-background px-4 py-3 md:-mx-6 md:px-6">
        <Button size="sm" onClick={onSave}>
          Save
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>

      <ProjectDangerZone project={project} />
    </div>
  );
}
