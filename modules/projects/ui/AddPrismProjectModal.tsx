'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import * as z from '@/shared/lib/zod';
import { openingGate, stagesFor } from '@/modules/projects/model/stage-gate-map';
import { getStageLabel } from '@/modules/projects/model/stage-gate-linker';
import { MARKET_NEWNESS_CHOICES, PROCESS_VARIANT_LABELS, TECHNOLOGY_NEWNESS_CHOICES, TRACK_TYPE_LABELS } from '@/modules/projects/model/project-labels';
import { PROJECT_NAME_MAX } from '@/modules/projects/model/prism-project';
import { isProductProject } from '@/modules/projects/model/project-lifecycle';
import { TRL_DESCRIPTIONS } from '@/modules/projects/model/trl';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import { useStore } from '@/composition/store';
import { labelize } from '@/shared/lib/format-utils';
import { newId } from '@/shared/lib/new-id';
import {
  InnovationTypeSchema,
  MarketNewnessSchema,
  PrismProjectSchema,
  ProcessVariantSchema,
  StageGateStageSchema,
  TechnologyNewnessSchema,
  TrackTypeSchema,
  trackFitsVariant,
} from '@/modules/projects/model/prism-project';
import { EVEN_PROBABILITIES, newFinancials, newProject } from '@/modules/projects/model/new-project';
import { DEFAULT_PORTFOLIO_ID } from '@/modules/portfolio/model';
import { RequiredMark } from '@/shared/components/FieldError';

/** Select items need a non-empty value; this one stands for a field nobody has filled in. */
const NOT_SET = 'not-set';

const AddPrismProjectSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required'),
    description: z.string().trim().min(1, 'Description is required'),
    stage: StageGateStageSchema,
    innovationType: InnovationTypeSchema,
    processVariant: ProcessVariantSchema,
    trackType: TrackTypeSchema,
    technologyNewness: TechnologyNewnessSchema.optional(),
    marketNewness: MarketNewnessSchema.optional(),
    trl: PrismProjectSchema.shape.trl.unwrap().optional(),
    sponsor: z.string().trim().min(1, 'Sponsor is required'),
    lead: z.string().trim().min(1, 'Lead is required'),
  })
  .refine(trackFitsVariant, { path: ['processVariant'], message: 'AI adoption runs on the RAPID process' })
  .refine((v) => stagesFor(v.processVariant).includes(v.stage), { path: ['stage'], message: 'This process has no such stage' });

type FormValues = z.infer<typeof AddPrismProjectSchema>;

/** `trigger` opens the dialog as Radix's own trigger, so closing it gives focus back there. */
export function AddPrismProjectModal({
  open,
  onOpenChange,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
}) {
  const router = useRouter();
  const addPrismProject = useStore((s) => s.addPrismProject);
  const prismPortfolio = useStore((s) => s.prismPortfolio);
  const defaultDiscountRate = useStore((s) => s.portfolioSettings.defaultDiscountRate);

  const form = useForm<FormValues>({
    resolver: zodResolver(AddPrismProjectSchema),
    defaultValues: {
      name: '',
      description: '',
      stage: 'discovery',
      innovationType: 'incremental',
      processVariant: 'full',
      trackType: 'commercial',
      sponsor: '',
      lead: '',
    },
  });

  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [form, open]);

  const [trackType, processVariant] = useWatch({ control: form.control, name: ['trackType', 'processVariant'] });
  const aiAdoption = trackType === 'ai-adoption';
  // The track picks the variant (AI adoption runs on RAPID) and the variant the stages.
  const variants = ProcessVariantSchema.options.filter((v) => trackFitsVariant({ trackType, processVariant: v }));
  // Radix Select reports '' when its options change under it; only a real variant moves the stage.
  function setVariant(value: string) {
    const variant = ProcessVariantSchema.safeParse(value);
    if (!variant.success) return;
    form.setValue('processVariant', variant.data);
    if (!stagesFor(variant.data).includes(form.getValues('stage'))) form.setValue('stage', 'discovery');
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>New Project</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          {/* noValidate: the schema reports every missing field at once; the browser showed one at a time. */}
          <form
            noValidate
            className="space-y-4"
            onSubmit={form.handleSubmit(async (values) => {
              // Chosen before the track became AI adoption, a rating is hidden: it is not the tool's.
              const product = isProductProject(values);
              const project = newProject(
                {
                  id: newId(),
                  portfolioId: prismPortfolio?.id ?? DEFAULT_PORTFOLIO_ID,
                  name: values.name,
                  description: values.description,
                  stage: values.stage,
                  gateNumber: openingGate(values.processVariant, values.stage),
                  innovationType: values.innovationType,
                  ...(product && values.technologyNewness && { technologyNewness: values.technologyNewness }),
                  ...(product && values.marketNewness && { marketNewness: values.marketNewness }),
                  ...(product && values.trl && { trl: values.trl }),
                  processVariant: values.processVariant,
                  trackType: values.trackType,
                  sponsor: values.sponsor,
                  lead: values.lead,
                  financials: newFinancials(defaultDiscountRate, EVEN_PROBABILITIES),
                },
                new Date().toISOString(),
              );
              // A refused save has said why; the form keeps the project.
              if (!(await addPrismProject(project))) return;
              onOpenChange(false);
              toast.success('Project added');
              router.push(`/pipeline/${project.id}`);
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Project Name <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Project name" required maxLength={PROJECT_NAME_MAX} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="lead"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Project Lead <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Lead name" required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Description <RequiredMark />
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      className="min-h-[96px]"
                      placeholder="Project summary and objectives"
                      required
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 md:grid-cols-3">
              <FormField
                control={form.control}
                name="trackType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Track Type</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        const track = TrackTypeSchema.safeParse(value);
                        if (!track.success) return;
                        field.onChange(track.data);
                        if (!trackFitsVariant({ trackType: track.data, processVariant })) setVariant(track.data === 'ai-adoption' ? 'rapid' : 'full');
                      }}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select track" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {TrackTypeSchema.options.map((t) => (
                          <SelectItem key={t} value={t}>
                            {TRACK_TYPE_LABELS[t]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="processVariant"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Process Variant</FormLabel>
                    <Select value={field.value} onValueChange={setVariant} disabled={aiAdoption}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select variant" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {variants.map((v) => (
                          <SelectItem key={v} value={v}>
                            {PROCESS_VARIANT_LABELS[v]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="stage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stage</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select stage" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {stagesFor(processVariant).map((s) => (
                          <SelectItem key={s} value={s}>
                            {getStageLabel(s, processVariant)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {/* An AI tool has no innovation type, newness or TRL. */}
              {!aiAdoption && (
                <>
                  <FormField
                    control={form.control}
                    name="innovationType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Innovation Type</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {InnovationTypeSchema.options.map((t) => (
                              <SelectItem key={t} value={t}>
                                {labelize(t)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="technologyNewness"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Technology Newness</FormLabel>
                        <Select
                          value={field.value === undefined ? NOT_SET : String(field.value)}
                          onValueChange={(value) => field.onChange(value === NOT_SET ? undefined : value)}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={NOT_SET}>Not set</SelectItem>
                            {TechnologyNewnessSchema.options.map((value) => (
                              <SelectItem key={value} value={value}>
                                {TECHNOLOGY_NEWNESS_CHOICES[value]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="marketNewness"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Market Newness</FormLabel>
                        <Select
                          value={field.value === undefined ? NOT_SET : String(field.value)}
                          onValueChange={(value) => field.onChange(value === NOT_SET ? undefined : value)}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={NOT_SET}>Not set</SelectItem>
                            {MarketNewnessSchema.options.map((value) => (
                              <SelectItem key={value} value={value}>
                                {MARKET_NEWNESS_CHOICES[value]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="trl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>TRL (Technology Readiness Level, 1-9)</FormLabel>
                        <Select
                          value={field.value === undefined ? NOT_SET : String(field.value)}
                          onValueChange={(value) => field.onChange(value === NOT_SET ? undefined : Number(value))}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={NOT_SET}>Not set</SelectItem>
                            {TRL_DESCRIPTIONS.map(({ level, label }) => (
                              <SelectItem key={level} value={String(level)}>
                                TRL {level} — {label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}
              <FormField
                control={form.control}
                name="sponsor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Sponsor <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Sponsor name" required {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Saving...' : 'Add Project'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
