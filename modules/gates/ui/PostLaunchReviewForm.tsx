'use client';

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useForm, useWatch, Controller, type Control, type DefaultValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/shared/lib/zod';
import { toast } from 'sonner';
import { CheckCircle, AlertTriangle, Clock } from 'lucide-react';
import { useShallow } from 'zustand/shallow';
import { useStore } from '@/composition/store';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { Label } from '@/shared/ui/label';
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group';
import { Textarea } from '@/shared/ui/textarea';
import { Card, CardContent } from '@/shared/ui/card';
import {
  calculateRevenueVariance,
  calculateCostVariance,
  calculateTimeVariance,
} from '@/modules/gates/model/value-realization';
import { approvedBaseline, type PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { POST_LAUNCH_ECO_CHECK_ITEMS } from '@/modules/gates/model/eco-design';
import { DiscardDraftConfirm } from './DiscardDraftConfirm';
import { ChecklistFieldset, checklistEntries, type ChecklistDraft } from './Checklist';
import { formatPercent, labelize, todayIso } from '@/shared/lib/format-utils';
import { radioArrowIndex } from '@/shared/lib/radio-arrow';
import { applyPatch } from '@/shared/lib/patch';
import { focusPageHeading } from '@/shared/lib/focus';

type NewPostLaunchReview = Omit<PostLaunchReview, 'id' | 'createdAt' | 'updatedAt'>;

const REVIEW_TYPES = ['initial', 'final'] as const;

const PostLaunchReviewFormSchema = z.object({
  projectedRevenue12m: z.string().optional(),
  actualRevenue12m: z.string().optional(),
  projectedTotalCost: z.string().optional(),
  actualTotalCost: z.string().optional(),
  targetLaunchDate: z.string().optional(),
  actualLaunchDate: z.string().optional(),
  reviewType: z.enum(REVIEW_TYPES, { error: 'Choose a review type' }),
  metFinancialObjectives: z.enum(['true', 'false'], { error: 'Choose yes or no' }),
  teamDeliveredAsPromised: z.enum(['true', 'false', '']).optional(),
  gateApprovedEcv: z.string().optional(),
  lessonsLearned: z.string().optional(),
  retrospectiveNotes: z.string().optional(),
  lessonTagsRaw: z.string().optional(),
  reviewedBy: z.string().min(1, 'Reviewer name is required'),
  reviewedAt: z.string().min(1, 'Review date is required'),
});

type FormValues = z.infer<typeof PostLaunchReviewFormSchema>;

interface ReviewPlan {
  baselineEcv: string;
  plannedLaunch: string;
  plannedDevCost: string;
}

/** A new review starts from the project's plan, signed by the last reviewer and dated today. */
function reviewDefaults(plan: ReviewPlan, reviewedBy: string): DefaultValues<FormValues> {
  return {
    projectedRevenue12m: '',
    actualRevenue12m: '',
    projectedTotalCost: plan.plannedDevCost,
    actualTotalCost: '',
    targetLaunchDate: plan.plannedLaunch,
    actualLaunchDate: '',
    teamDeliveredAsPromised: '',
    gateApprovedEcv: plan.baselineEcv,
    lessonsLearned: '',
    retrospectiveNotes: '',
    lessonTagsRaw: '',
    reviewedBy,
    reviewedAt: todayIso(),
  };
}

function parseOptionalNumber(value: string | undefined): number | undefined {
  if (!value || value.trim() === '') return undefined;
  const n = parseFloat(value);
  return isNaN(n) ? undefined : n;
}

const REVIEWER_KEY = 'prismos-reviewer-name';

type MoneyFieldName = 'projectedRevenue12m' | 'actualRevenue12m' | 'projectedTotalCost' | 'actualTotalCost' | 'gateApprovedEcv';

/** A dollar field of the review: grouped digits on screen, the plain number as text in the form. */
function MoneyField({ control, name, placeholder, className }: {
  control: Control<FormValues>;
  name: MoneyFieldName;
  placeholder: string;
  className?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <MoneyInput
          ref={field.ref}
          id={name}
          name={field.name}
          placeholder={placeholder}
          {...(className === undefined ? {} : { className })}
          value={field.value ?? ''}
          onChange={(value) => field.onChange(String(value))}
          onBlur={field.onBlur}
        />
      )}
    />
  );
}

/** Days late or early: "On time", "3d early", "5d late". */
function scheduleVarianceLabel(daysDelta: number): string {
  if (daysDelta === 0) return 'On time';
  return daysDelta < 0 ? `${Math.abs(daysDelta)}d early` : `${daysDelta}d late`;
}

interface Props {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PostLaunchReviewForm({ projectId, open, onOpenChange }: Props) {
  const { project, gateReviews, addPostLaunchReview } = useStore(
    useShallow((s) => ({
      project: s.prismProjects.find((p) => p.id === projectId),
      gateReviews: s.gateReviews,
      addPostLaunchReview: s.addPostLaunchReview,
    })),
  );
  const baseline = useMemo(
    () => approvedBaseline(gateReviews.filter((review) => review.projectId === projectId)),
    [gateReviews, projectId],
  );
  const baselineEcv = baseline === null ? '' : String(baseline.ecv);
  // The project's own plan starts the review: its target launch date and planned development cost.
  const plannedLaunch = project?.targetLaunchDate ?? '';
  const plannedDevCost = project && project.financials.devCost > 0 ? String(project.financials.devCost) : '';
  // Eco-design answers for the launch and after (G-13); closing the form drops them.
  const ecoItems = POST_LAUNCH_ECO_CHECK_ITEMS;
  const [ecoDraft, setEcoDraft] = useState<ChecklistDraft>({});
  const close = () => {
    setEcoDraft({});
    onOpenChange(false);
  };
  // Opened from a plain button, not a DialogTrigger: Radix would return focus to <body> (B-09).
  const opener = useRef<HTMLElement | null>(null);
  const content = useRef<HTMLDivElement>(null);
  // Once anything is entered, a stray click outside leaves the review open, and Escape, the close
  // button or Cancel ask before the draft goes (B-18).
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const requestClose = () => {
    if (isDirty || Object.keys(ecoDraft).length > 0) setConfirmingDiscard(true);
    else close();
  };

  const {
    register,
    control,
    handleSubmit,
    reset,
    resetField,
    formState: { errors, isDirty, isSubmitting, isSubmitSuccessful },
  } = useForm<FormValues>({
    resolver: zodResolver(PostLaunchReviewFormSchema),
    defaultValues: reviewDefaults({ baselineEcv, plannedLaunch, plannedDevCost }, ''),
  });

  // Gate reviews can load after the form mounts.
  useEffect(() => {
    resetField('gateApprovedEcv', { defaultValue: baselineEcv });
  }, [baselineEcv, resetField]);

  // Each opening starts a new review from the plan as it is then.
  const startReview = useEffectEvent(() => {
    reset(reviewDefaults({ baselineEcv, plannedLaunch, plannedDevCost }, window.localStorage.getItem(REVIEWER_KEY) ?? ''));
  });
  useEffect(() => {
    if (open) startReview();
  }, [open]);

  const watched = useWatch({
    control,
    name: [
      'projectedRevenue12m',
      'actualRevenue12m',
      'projectedTotalCost',
      'actualTotalCost',
      'targetLaunchDate',
      'actualLaunchDate',
    ],
  });

  const variances = useMemo(() => {
    const [projRev, actRev, projCost, actCost, tgtDate, actDate] = watched;

    const revProj = parseOptionalNumber(projRev);
    const revAct = parseOptionalNumber(actRev);
    const costProj = parseOptionalNumber(projCost);
    const costAct = parseOptionalNumber(actCost);

    const revenue =
      revProj != null && revAct != null
        ? calculateRevenueVariance(revAct, revProj)
        : null;

    const cost =
      costProj != null && costAct != null
        ? calculateCostVariance(costAct, costProj)
        : null;

    const time =
      tgtDate && actDate
        ? calculateTimeVariance(actDate, tgtDate)
        : null;

    return { revenue, cost, time };
  }, [watched]);

  const onSubmit = handleSubmit((values) => {
    window.localStorage.setItem(REVIEWER_KEY, values.reviewedBy);

    const tags = values.lessonTagsRaw
      ? values.lessonTagsRaw
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : undefined;

    const gateApprovedEcv = parseOptionalNumber(values.gateApprovedEcv);
    const ecoCheck = checklistEntries(ecoItems, ecoDraft);
    // Required fields first; an empty optional input leaves its key out.
    addPostLaunchReview(applyPatch<NewPostLaunchReview>({
      projectId,
      reviewType: values.reviewType,
      metFinancialObjectives: values.metFinancialObjectives === 'true',
      reviewedBy: values.reviewedBy,
      reviewedAt: values.reviewedAt,
    }, {
      projectedRevenue12m: parseOptionalNumber(values.projectedRevenue12m),
      actualRevenue12m: parseOptionalNumber(values.actualRevenue12m),
      projectedTotalCost: parseOptionalNumber(values.projectedTotalCost),
      actualTotalCost: parseOptionalNumber(values.actualTotalCost),
      targetLaunchDate: values.targetLaunchDate || undefined,
      actualLaunchDate: values.actualLaunchDate || undefined,
      teamDeliveredAsPromised: values.teamDeliveredAsPromised ? values.teamDeliveredAsPromised === 'true' : undefined,
      gateApprovedEcv,
      gateApprovedAt: baseline !== null && gateApprovedEcv === baseline.ecv ? baseline.gate : undefined,
      lessonsLearned: values.lessonsLearned || undefined,
      retrospectiveNotes: values.retrospectiveNotes || undefined,
      lessonTags: tags,
      ecoCheck: ecoCheck.length > 0 ? ecoCheck : undefined,
    }));

    toast.success(values.reviewType === 'final' ? 'Post-launch review submitted. Project complete.' : 'Post-launch review submitted.');
    close();
  });

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        <DialogContent
          ref={content}
          className="max-h-[90vh] max-w-2xl overflow-y-auto"
          onOpenAutoFocus={() => {
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // A Final review removes the banner that opened the form: then the page heading (B-09).
            if (opener.current?.isConnected) opener.current.focus();
            else focusPageHeading();
          }}
          onInteractOutside={(event) => {
            if (isDirty || Object.keys(ecoDraft).length > 0) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>Post-Launch Review</DialogTitle>
            {project && (
              <p className="text-sm text-muted-foreground">{project.name}</p>
            )}
          </DialogHeader>

          <form onSubmit={onSubmit} className="space-y-6 pt-2" aria-label="Post-launch review form">

            {/* Review type */}
            <div className="space-y-2">
              <Label>
                Review type <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
              </Label>
              <Controller
                name="reviewType"
                control={control}
                render={({ field }) => (
                  <RadioGroup
                    value={field.value ?? ''}
                    onValueChange={field.onChange}
                    className="flex gap-4"
                    aria-label="Review type"
                  >
                    {REVIEW_TYPES.map((type, index) => (
                      <div key={type} className="flex items-center gap-2">
                        <RadioGroupItem
                          value={type}
                          id={`reviewType-${type}`}
                          // The first arrow on the radio focused as the dialog opens moved focus
                          // without choosing (B-31): the arrow chooses the radio it moves to.
                          onKeyDown={(event) => {
                            const to = radioArrowIndex(event.key, index, REVIEW_TYPES.length);
                            if (to !== null) field.onChange(REVIEW_TYPES[to]);
                          }}
                        />
                        <Label htmlFor={`reviewType-${type}`}>{labelize(type)}</Label>
                      </div>
                    ))}
                  </RadioGroup>
                )}
              />
              {errors.reviewType && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.reviewType.message}
                </p>
              )}
            </div>

            {/* Revenue */}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Revenue — 12-month ($)</legend>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="projectedRevenue12m">Projected</Label>
                  <MoneyField control={control} name="projectedRevenue12m" placeholder="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="actualRevenue12m">Actual</Label>
                  <MoneyField control={control} name="actualRevenue12m" placeholder="0" />
                </div>
              </div>
            </fieldset>

            {/* Cost */}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Development Cost ($)</legend>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="projectedTotalCost">Projected</Label>
                  <MoneyField control={control} name="projectedTotalCost" placeholder="0" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="actualTotalCost">Actual</Label>
                  <MoneyField control={control} name="actualTotalCost" placeholder="0" />
                </div>
              </div>
            </fieldset>

            {/* Launch date */}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Launch Date</legend>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="targetLaunchDate">Target</Label>
                  <Input id="targetLaunchDate" type="date" {...register('targetLaunchDate')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="actualLaunchDate">Actual</Label>
                  <Input id="actualLaunchDate" type="date" {...register('actualLaunchDate')} />
                </div>
              </div>
            </fieldset>

            {/* Live variance cards */}
            {(variances.revenue || variances.cost || variances.time) && (
              <div className="grid grid-cols-3 gap-3">
                {variances.revenue && variances.revenue.variancePercent != null && (
                  <VarianceCard
                    label="Revenue Variance"
                    value={formatPercent(variances.revenue.variancePercent * 100)}
                    positive={variances.revenue.variancePercent >= 0}
                    icon={
                      variances.revenue.variancePercent >= 0
                        ? <CheckCircle className="h-4 w-4" aria-hidden="true" />
                        : <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    }
                  />
                )}
                {variances.cost && variances.cost.variancePercent != null && (
                  <VarianceCard
                    label="Cost Variance"
                    value={formatPercent(variances.cost.variancePercent * 100)}
                    positive={variances.cost.variancePercent <= 0}
                    icon={
                      variances.cost.variancePercent <= 0
                        ? <CheckCircle className="h-4 w-4" aria-hidden="true" />
                        : <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    }
                  />
                )}
                {variances.time && (
                  <VarianceCard
                    label="Schedule Variance"
                    value={scheduleVarianceLabel(variances.time.daysDelta)}
                    positive={variances.time.onTime}
                    icon={<Clock className="h-4 w-4" aria-hidden="true" />}
                  />
                )}
              </div>
            )}

            {/* Met financial objectives */}
            <div className="space-y-2">
              <Label>
                Met financial objectives?{' '}
                <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
              </Label>
              <Controller
                name="metFinancialObjectives"
                control={control}
                render={({ field }) => (
                  <RadioGroup
                    value={field.value ?? ''}
                    onValueChange={field.onChange}
                    className="flex gap-4"
                    aria-label="Met financial objectives"
                  >
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="true" id="metFin-yes" />
                      <Label htmlFor="metFin-yes">Yes</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="false" id="metFin-no" />
                      <Label htmlFor="metFin-no">No</Label>
                    </div>
                  </RadioGroup>
                )}
              />
              {errors.metFinancialObjectives && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.metFinancialObjectives.message}
                </p>
              )}
            </div>

            {/* Team delivered */}
            <div className="space-y-2">
              <Label>Team delivered as promised?</Label>
              <Controller
                name="teamDeliveredAsPromised"
                control={control}
                render={({ field }) => (
                  <RadioGroup
                    value={field.value ?? ''}
                    onValueChange={field.onChange}
                    className="flex gap-4"
                    aria-label="Team delivered as promised"
                  >
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="true" id="team-yes" />
                      <Label htmlFor="team-yes">Yes</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="false" id="team-no" />
                      <Label htmlFor="team-no">No</Label>
                    </div>
                  </RadioGroup>
                )}
              />
            </div>

            {/* Gate approved ECV */}
            <div className="space-y-1.5">
              <Label htmlFor="gateApprovedEcv">Gate-Approved ECV ($, optional)</Label>
              <MoneyField control={control} name="gateApprovedEcv" placeholder="ECV at Investment Case gate" className="w-60" />
            </div>

            {/* Lessons learned */}
            <div className="space-y-1.5">
              <Label htmlFor="lessonsLearned">Lessons Learned</Label>
              <Textarea
                id="lessonsLearned"
                rows={3}
                placeholder="What went well? What would you do the same?"
                {...register('lessonsLearned')}
              />
            </div>

            {/* Retrospective notes */}
            <div className="space-y-1.5">
              <Label htmlFor="retrospectiveNotes">Retrospective Notes</Label>
              <Textarea
                id="retrospectiveNotes"
                rows={3}
                placeholder="What would you do differently next time?"
                {...register('retrospectiveNotes')}
              />
            </div>

            {/* Lesson tags */}
            <div className="space-y-1.5">
              <Label htmlFor="lessonTagsRaw">Lesson Tags (comma-separated)</Label>
              <Input
                id="lessonTagsRaw"
                placeholder="market-sizing, cost-estimation, timeline"
                {...register('lessonTagsRaw')}
              />
            </div>

            <ChecklistFieldset legend="Eco-design" idPrefix="eco" items={ecoItems} value={ecoDraft} onChange={setEcoDraft} />

            {/* Reviewer */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="reviewedBy">
                  Reviewer Name <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                </Label>
                <Input
                  id="reviewedBy"
                  placeholder="Your name"
                  {...register('reviewedBy')}
                  aria-describedby={errors.reviewedBy ? 'reviewedBy-error' : undefined}
                />
                {errors.reviewedBy && (
                  <p id="reviewedBy-error" className="text-xs text-destructive" role="alert">
                    {errors.reviewedBy.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reviewedAt">
                  Review Date <span className="text-red-600 dark:text-red-400" aria-hidden="true">*</span>
                </Label>
                <Input
                  id="reviewedAt"
                  type="date"
                  aria-describedby={errors.reviewedAt ? 'reviewedAt-error' : undefined}
                  {...register('reviewedAt')}
                />
                {errors.reviewedAt && (
                  <p id="reviewedAt-error" className="text-xs text-destructive" role="alert">
                    {errors.reviewedAt.message}
                  </p>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={requestClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || isSubmitSuccessful}
                className="bg-navy-800 text-white hover:bg-navy-800/90"
              >
                <CheckCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                Submit Review
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <DiscardDraftConfirm
        open={confirmingDiscard}
        onOpenChange={setConfirmingDiscard}
        title="Discard this post-launch review?"
        onDiscard={close}
        returnFocus={() => (content.current?.isConnected ? content.current.focus() : opener.current?.focus())}
      />
    </>
  );
}

interface VarianceCardProps {
  label: string;
  value: string;
  positive: boolean;
  icon: React.ReactNode;
}

function VarianceCard({ label, value, positive, icon }: VarianceCardProps) {
  return (
    <Card
      className={
        positive
          ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950'
          : 'border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-950'
      }
    >
      <CardContent className="flex flex-col items-center gap-1 p-3 text-center">
        <span className={positive ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}>{icon}</span>
        <span className="text-xs text-muted-foreground">{label}</span>
        <span
          className={`text-sm font-semibold ${
            positive ? 'text-emerald-800 dark:text-emerald-200' : 'text-red-800 dark:text-red-200'
          }`}
        >
          {value}
        </span>
      </CardContent>
    </Card>
  );
}
