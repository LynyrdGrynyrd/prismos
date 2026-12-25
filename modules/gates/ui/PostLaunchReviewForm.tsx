'use client';

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useForm, useWatch, Controller, type Control, type DefaultValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { CheckCircle } from 'lucide-react';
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
import type { ChecklistDraft } from '@/modules/gates/model/checklist';
import { POST_LAUNCH_ECO_CHECK_ITEMS } from '@/modules/gates/model/eco-design';
import {
  PostLaunchDraftSchema,
  draftResults,
  ecoDraftOf,
  enteredReview,
  newPostLaunchDraft,
  postLaunchDraftOf,
  type PostLaunchDraft,
} from '@/modules/gates/model/post-launch-draft';
import { PostLaunchReviewTypeSchema, approvedBaseline, type PostLaunchReview } from '@/modules/gates/model/post-launch-review';
import { launchResults } from '@/modules/gates/model/value-realization';
import { DiscardDraftConfirm } from '@/shared/components/DiscardDraftConfirm';
import { labelize, todayIso } from '@/shared/lib/format-utils';
import { radioArrowIndex } from '@/shared/lib/radio-arrow';
import { applyPatch, changesBetween } from '@/shared/lib/patch';
import { FieldError, RequiredMark } from '@/shared/components/FieldError';
import { useOpenerFocus } from '@/shared/hooks/use-opener-focus';
import { REVIEWER_NAME_KEY } from '@/platform/storage/client-storage';
import { ChecklistFieldset } from './Checklist';
import { focusFirstError } from './focus-first-error';
import { LaunchResults } from './LaunchResults';

type NewPostLaunchReview = Omit<PostLaunchReview, 'id' | 'createdAt' | 'updatedAt'>;
type MoneyFieldName = 'projectedRevenue12m' | 'actualRevenue12m' | 'projectedTotalCost' | 'actualTotalCost' | 'gateApprovedEcv';
type ChoiceFieldName = 'reviewType' | 'metFinancialObjectives' | 'teamDeliveredAsPromised';

const YES_NO = [
  { value: 'true', label: 'Yes' },
  { value: 'false', label: 'No' },
] as const;
const REVIEW_TYPES = PostLaunchReviewTypeSchema.options.map((type) => ({ value: type, label: labelize(type) }));

/** A dollar field of the review: grouped digits on screen, the plain number as text in the form. */
function MoneyField({ control, name, label, placeholder = '0', className }: {
  control: Control<PostLaunchDraft>;
  name: MoneyFieldName;
  label: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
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
    </div>
  );
}

/** One question answered by radio buttons. */
function ChoiceField({ control, name, label, options, required = false }: {
  control: Control<PostLaunchDraft>;
  name: ChoiceFieldName;
  label: string;
  options: readonly { value: string; label: string }[];
  required?: boolean;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <div className="space-y-2">
          <Label>
            {label} {required && <RequiredMark />}
          </Label>
          <RadioGroup
            value={field.value ?? ''}
            onValueChange={field.onChange}
            className="flex gap-4"
            aria-label={label.replace(/\?$/, '')}
            aria-required={required}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${name}-error` : undefined}
          >
            {options.map((option, index) => (
              <div key={option.value} className="flex items-center gap-2">
                <RadioGroupItem
                  value={option.value}
                  id={`${name}-${option.value}`}
                  // The first arrow on the radio focused as the dialog opens moved focus without
                  // choosing: the arrow chooses the radio it moves to.
                  onKeyDown={(event) => {
                    const to = radioArrowIndex(event.key, index, options.length);
                    if (to !== null) field.onChange(options[to]!.value);
                  }}
                />
                <Label htmlFor={`${name}-${option.value}`}>{option.label}</Label>
              </div>
            ))}
          </RadioGroup>
          {error && <FieldError id={`${name}-error`}>{error.message}</FieldError>}
        </div>
      )}
    />
  );
}

interface Props {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The recorded review to correct; a new one when left out. Its type, which acted on the project, stays. */
  review?: PostLaunchReview;
}

export function PostLaunchReviewForm({ projectId, open, onOpenChange, review }: Props) {
  const { project, gateReviews, addPostLaunchReview, updatePostLaunchReview } = useStore(
    useShallow((s) => ({
      project: s.prismProjects.find((p) => p.id === projectId),
      gateReviews: s.gateReviews,
      addPostLaunchReview: s.addPostLaunchReview,
      updatePostLaunchReview: s.updatePostLaunchReview,
    })),
  );
  // An edited review keeps the baseline it was written against.
  const baseline = useMemo(
    () =>
      review?.gateApprovedEcv !== undefined && review.gateApprovedAt !== undefined
        ? { ecv: review.gateApprovedEcv, gate: review.gateApprovedAt }
        : approvedBaseline(gateReviews.filter((r) => r.projectId === projectId)),
    [gateReviews, projectId, review],
  );
  const baselineEcv = baseline === null ? '' : String(baseline.ecv);
  const defaults = (reviewedBy: string): DefaultValues<PostLaunchDraft> =>
    review ? postLaunchDraftOf(review) : newPostLaunchDraft(project, baseline, reviewedBy, todayIso());

  // Eco-design answers for the launch and after; closing the form drops them.
  const recordedEco = ecoDraftOf(review);
  const [ecoEdits, setEcoEdits] = useState<ChecklistDraft | null>(null);
  const ecoDraft = ecoEdits ?? recordedEco;
  const close = () => {
    setEcoEdits(null);
    onOpenChange(false);
  };
  // Opened from a plain button, not a DialogTrigger: Radix would return focus to <body>.
  const { opener, focusHandlers: openerFocus } = useOpenerFocus({ fallbackToHeading: true });
  const content = useRef<HTMLDivElement>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    resetField,
    setError,
    formState: { defaultValues: openedWith, errors, isDirty, isSubmitting, isSubmitSuccessful, submitCount },
  } = useForm<PostLaunchDraft>({
    resolver: zodResolver(PostLaunchDraftSchema),
    defaultValues: defaults(''),
    // focusFirstError does it, for the radio groups too.
    shouldFocusError: false,
  });

  // Once anything is entered, a stray click outside leaves the review open, and Escape, the close
  // button or Cancel ask before the draft goes.
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const touched = isDirty || JSON.stringify(ecoDraft) !== JSON.stringify(recordedEco);
  const requestClose = () => {
    if (touched) setConfirmingDiscard(true);
    else close();
  };

  // Gate reviews can load after the form mounts.
  useEffect(() => {
    if (!review) resetField('gateApprovedEcv', { defaultValue: baselineEcv });
  }, [baselineEcv, resetField, review]);

  // Each opening starts again from the plan, or the recorded review, as it is then.
  const start = useEffectEvent(() => {
    reset(defaults(window.localStorage.getItem(REVIEWER_NAME_KEY) ?? ''));
  });
  useEffect(() => {
    if (open) start();
  }, [open]);

  const entered = useWatch({ control });
  const results = launchResults(draftResults(entered));

  const form = useRef<HTMLFormElement>(null);
  const showErrors = useEffectEvent(() => {
    if (!isSubmitSuccessful) focusFirstError(form.current);
  });
  useEffect(() => {
    if (submitCount > 0) showErrors();
  }, [submitCount]);

  const onSubmit = handleSubmit(async (values) => {
    const fields = enteredReview(values, ecoDraft, baseline);
    let saved: boolean;
    if (review) {
      // Only what this form changed: the review may have been corrected elsewhere since it opened.
      const opened = enteredReview(openedWith as PostLaunchDraft, recordedEco, baseline);
      const { reviewType: _reviewType, ...patch } = changesBetween(opened, fields);
      saved = await updatePostLaunchReview(review.id, patch);
    } else {
      // Required fields first; an empty optional input leaves its key out.
      const { reviewType, metFinancialObjectives, reviewedBy, reviewedAt } = fields;
      saved = await addPostLaunchReview(
        applyPatch<NewPostLaunchReview>({ projectId, reviewType, metFinancialObjectives, reviewedBy, reviewedAt }, fields),
      );
    }
    if (!saved) {
      // It has said why. An error, so the form counts as not submitted and can be sent again.
      setError('root', { type: 'refused' });
      return;
    }
    window.localStorage.setItem(REVIEWER_NAME_KEY, values.reviewedBy);
    if (review) toast.success('Post-launch review updated.');
    else toast.success(values.reviewType === 'final' ? 'Post-launch review submitted. Project complete.' : 'Post-launch review submitted.');
    close();
  });

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        <DialogContent
          ref={content}
          className="max-h-[90vh] max-w-2xl overflow-y-auto"
          // A Final review removes the banner that opened the form: then the page heading.
          {...openerFocus}
          onInteractOutside={(event) => {
            if (touched) event.preventDefault();
          }}
        >
          <DialogHeader>
            <DialogTitle>{review ? `Edit ${labelize(review.reviewType)} Post-Launch Review` : 'Post-Launch Review'}</DialogTitle>
            {project && (
              <p className="text-sm text-muted-foreground">{project.name}</p>
            )}
          </DialogHeader>

          <form ref={form} onSubmit={onSubmit} className="space-y-6 pt-2" aria-label="Post-launch review form" noValidate>
            {!review && <ChoiceField control={control} name="reviewType" label="Review type" options={REVIEW_TYPES} required />}

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Revenue — 12-month ($)</legend>
              <div className="grid grid-cols-2 gap-4">
                <MoneyField control={control} name="projectedRevenue12m" label="Projected" />
                <MoneyField control={control} name="actualRevenue12m" label="Actual" />
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Development Cost ($)</legend>
              <div className="grid grid-cols-2 gap-4">
                <MoneyField control={control} name="projectedTotalCost" label="Projected" />
                <MoneyField control={control} name="actualTotalCost" label="Actual" />
              </div>
            </fieldset>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Launch Date</legend>
              <div className="grid grid-cols-2 gap-4">
                {([['targetLaunchDate', 'Target'], ['actualLaunchDate', 'Actual']] as const).map(([name, label]) => (
                  <div key={name} className="space-y-1.5">
                    <Label htmlFor={name}>{label}</Label>
                    <Input
                      id={name}
                      type="date"
                      {...register(name)}
                      aria-invalid={errors[name] ? true : undefined}
                      aria-describedby={errors[name] ? `${name}-error` : undefined}
                    />
                    {errors[name] && <FieldError id={`${name}-error`}>{errors[name].message}</FieldError>}
                  </div>
                ))}
              </div>
            </fieldset>

            <LaunchResults results={results} />

            <ChoiceField control={control} name="metFinancialObjectives" label="Met financial objectives?" options={YES_NO} required />
            <ChoiceField control={control} name="teamDeliveredAsPromised" label="Team delivered as promised?" options={YES_NO} />

            <MoneyField
              control={control}
              name="gateApprovedEcv"
              label="Gate-Approved ECV ($, optional)"
              placeholder="ECV at Investment Case gate"
              className="w-60"
            />

            <div className="space-y-1.5">
              <Label htmlFor="lessonsLearned">Lessons Learned</Label>
              <Textarea
                id="lessonsLearned"
                rows={3}
                placeholder="What went well? What would you do the same?"
                {...register('lessonsLearned')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="retrospectiveNotes">Retrospective Notes</Label>
              <Textarea
                id="retrospectiveNotes"
                rows={3}
                placeholder="What would you do differently next time?"
                {...register('retrospectiveNotes')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lessonTagsRaw">Lesson Tags (comma-separated)</Label>
              <Input
                id="lessonTagsRaw"
                placeholder="market-sizing, cost-estimation, timeline"
                {...register('lessonTagsRaw')}
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Eco-design</p>
              <ChecklistFieldset
                label="Eco-design"
                idPrefix="eco"
                items={POST_LAUNCH_ECO_CHECK_ITEMS}
                value={ecoDraft}
                onChange={setEcoEdits}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="reviewedBy">
                  Reviewer Name <RequiredMark />
                </Label>
                <Input
                  id="reviewedBy"
                  placeholder="Your name"
                  {...register('reviewedBy')}
                  aria-required
                  aria-invalid={errors.reviewedBy ? true : undefined}
                  aria-describedby={errors.reviewedBy ? 'reviewedBy-error' : undefined}
                />
                {errors.reviewedBy && <FieldError id="reviewedBy-error">{errors.reviewedBy.message}</FieldError>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reviewedAt">
                  Review Date <RequiredMark />
                </Label>
                <Input
                  id="reviewedAt"
                  type="date"
                  {...register('reviewedAt')}
                  aria-required
                  aria-invalid={errors.reviewedAt ? true : undefined}
                  aria-describedby={errors.reviewedAt ? 'reviewedAt-error' : undefined}
                />
                {errors.reviewedAt && <FieldError id="reviewedAt-error">{errors.reviewedAt.message}</FieldError>}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={requestClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || isSubmitSuccessful}>
                <CheckCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                {review ? 'Save Review' : 'Submit Review'}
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
